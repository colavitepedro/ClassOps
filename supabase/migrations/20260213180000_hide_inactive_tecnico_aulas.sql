BEGIN;

-- Hide classes of inactive technicians from all authenticated users,
-- including admin users, while keeping existing ownership constraints.
DROP POLICY IF EXISTS p_aula_owner_all_scoped ON public.aula;
CREATE POLICY p_aula_owner_all_scoped
  ON public.aula
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.tecnico t
      WHERE t.id_tec = aula.id_tec_criador
        AND t.ativo = true
    )
    AND (
      public.is_admin()
      OR (
        id_tec_criador = public.current_tecnico_id()
        AND public.can_access_lab(id_lab)
        AND EXISTS (
          SELECT 1
          FROM public.turma tt
          WHERE tt.id_turma = aula.id_turma
            AND tt.id_tec_criador = public.current_tecnico_id()
        )
      )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.tecnico t
      WHERE t.id_tec = aula.id_tec_criador
        AND t.ativo = true
    )
    AND (
      public.is_admin()
      OR (
        id_tec_criador = public.current_tecnico_id()
        AND public.can_access_lab(id_lab)
        AND EXISTS (
          SELECT 1
          FROM public.turma tt
          WHERE tt.id_turma = aula.id_turma
            AND tt.id_tec_criador = public.current_tecnico_id()
        )
      )
    )
  );

NOTIFY pgrst, 'reload schema';

COMMIT;
