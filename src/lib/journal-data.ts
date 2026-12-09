// Reads of the journal. They run in the browser as the signed-in person, so the
// database access rules decide what each parent or team member can see.
import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";

export const childrenQuery = () =>
  queryOptions({
    queryKey: ["children"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("children")
        .select("id, first_name, child_members(email, role)")
        .order("first_name");
      if (error) throw error;
      return data;
    },
  });

export const childQuery = (childId: string) =>
  queryOptions({
    queryKey: ["child", childId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("children")
        .select("id, first_name, child_members(id, email, role)")
        .eq("id", childId)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      return data;
    },
  });

export const entriesQuery = (childId: string, day: string) =>
  queryOptions({
    queryKey: ["entries", childId, day],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("entries")
        .select("id, type, heure, valeur, detail, author_id")
        .eq("child_id", childId)
        .eq("day", day)
        .order("heure")
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });
