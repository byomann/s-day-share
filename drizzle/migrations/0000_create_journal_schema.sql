CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  first_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own profile select" ON public.profiles FOR SELECT TO authenticated USING (id = (select auth.uid()));
CREATE POLICY "Own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (select auth.uid()));
CREATE POLICY "Own profile update" ON public.profiles FOR UPDATE TO authenticated USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  BEGIN
    INSERT INTO public.profiles (id, first_name)
    VALUES (
      NEW.id,
      COALESCE(
        NULLIF(trim(NEW.raw_user_meta_data ->> 'first_name'), ''),
        NULLIF(trim(NEW.raw_user_meta_data ->> 'given_name'), ''),
        NULLIF(split_part(trim(COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', '')), ' ', 1), ''),
        split_part(COALESCE(NEW.email, ''), '@', 1)
      )
    )
    ON CONFLICT (id) DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM public, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TABLE public.children (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name text NOT NULL CHECK (char_length(trim(first_name)) BETWEEN 1 AND 60),
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX children_created_by_idx ON public.children (created_by);

CREATE TABLE public.child_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id uuid NOT NULL REFERENCES public.children(id) ON DELETE CASCADE,
  email text NOT NULL CHECK (email = lower(email) AND char_length(email) BETWEEN 3 AND 255),
  role text NOT NULL CHECK (role IN ('equipe', 'parent')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (child_id, email)
);
CREATE INDEX child_members_email_idx ON public.child_members (email, child_id);

CREATE TABLE public.entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id uuid NOT NULL REFERENCES public.children(id) ON DELETE CASCADE,
  day date NOT NULL,
  type text NOT NULL CHECK (type IN ('arrivee','depart','repas','sieste','change','humeur','activite','temperature','soin','observation','ramener','mot')),
  heure text NOT NULL DEFAULT '' CHECK (heure = '' OR heure ~ '^\d{2}:\d{2}$'),
  valeur text NOT NULL DEFAULT '' CHECK (char_length(valeur) <= 2000),
  detail text NOT NULL DEFAULT '' CHECK (char_length(detail) <= 2000),
  author_id uuid NOT NULL DEFAULT auth.uid(),
  author_name text NOT NULL DEFAULT '' CHECK (char_length(author_name) <= 80),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX entries_child_day_idx ON public.entries (child_id, day, heure);

CREATE OR REPLACE FUNCTION public.my_child_ids()
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT child_id FROM public.child_members
  WHERE email = lower(auth.jwt() ->> 'email')
$$;
CREATE OR REPLACE FUNCTION public.my_team_child_ids()
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT child_id FROM public.child_members
  WHERE email = lower(auth.jwt() ->> 'email') AND role = 'equipe'
$$;
REVOKE EXECUTE ON FUNCTION public.my_child_ids() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.my_team_child_ids() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_child_ids() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.my_team_child_ids() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.add_child_creator_member()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_email text := lower(auth.jwt() ->> 'email');
BEGIN
  IF v_email IS NOT NULL AND v_email <> '' THEN
    INSERT INTO public.child_members (child_id, email, role)
    VALUES (NEW.id, v_email, 'equipe')
    ON CONFLICT (child_id, email) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.add_child_creator_member() FROM public, anon, authenticated;
CREATE TRIGGER children_add_creator AFTER INSERT ON public.children
  FOR EACH ROW EXECUTE FUNCTION public.add_child_creator_member();

GRANT SELECT, INSERT, UPDATE, DELETE ON public.children TO authenticated;
GRANT ALL ON public.children TO service_role;
ALTER TABLE public.children ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members see their children" ON public.children FOR SELECT TO authenticated
  USING (id IN (select public.my_child_ids()) OR created_by = (select auth.uid()));
CREATE POLICY "Signed-in users add children" ON public.children FOR INSERT TO authenticated
  WITH CHECK (created_by = (select auth.uid()));
CREATE POLICY "Team updates children" ON public.children FOR UPDATE TO authenticated
  USING (id IN (select public.my_team_child_ids())) WITH CHECK (id IN (select public.my_team_child_ids()));
CREATE POLICY "Team deletes children" ON public.children FOR DELETE TO authenticated
  USING (id IN (select public.my_team_child_ids()));

GRANT SELECT, INSERT, DELETE ON public.child_members TO authenticated;
GRANT ALL ON public.child_members TO service_role;
ALTER TABLE public.child_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Team and self see members" ON public.child_members FOR SELECT TO authenticated
  USING (child_id IN (select public.my_team_child_ids()) OR email = lower((select auth.jwt()) ->> 'email'));
CREATE POLICY "Team adds members" ON public.child_members FOR INSERT TO authenticated
  WITH CHECK (child_id IN (select public.my_team_child_ids()));
CREATE POLICY "Team removes members" ON public.child_members FOR DELETE TO authenticated
  USING (child_id IN (select public.my_team_child_ids()));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.entries TO authenticated;
GRANT ALL ON public.entries TO service_role;
ALTER TABLE public.entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read entries" ON public.entries FOR SELECT TO authenticated
  USING (child_id IN (select public.my_child_ids()));
CREATE POLICY "Team writes, parents send notes" ON public.entries FOR INSERT TO authenticated
  WITH CHECK (
    author_id = (select auth.uid())
    AND (
      child_id IN (select public.my_team_child_ids())
      OR (type = 'mot' AND child_id IN (select public.my_child_ids()))
    )
  );
CREATE POLICY "Team updates entries" ON public.entries FOR UPDATE TO authenticated
  USING (child_id IN (select public.my_team_child_ids()))
  WITH CHECK (child_id IN (select public.my_team_child_ids()));
CREATE POLICY "Team deletes, parents delete own notes" ON public.entries FOR DELETE TO authenticated
  USING (
    child_id IN (select public.my_team_child_ids())
    OR (type = 'mot' AND author_id = (select auth.uid()) AND child_id IN (select public.my_child_ids()))
  );