export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      aula: {
        Row: {
          cor_hex: string
          data_aula: string
          fim_aula: string
          id_aula: number
          id_lab: number
          id_turma: number
          inicio_aula: string
          observacoes: string | null
        }
        Insert: {
          cor_hex?: string
          data_aula: string
          fim_aula: string
          id_aula?: number
          id_lab: number
          id_turma: number
          inicio_aula: string
          observacoes?: string | null
        }
        Update: {
          cor_hex?: string
          data_aula?: string
          fim_aula?: string
          id_aula?: number
          id_lab?: number
          id_turma?: number
          inicio_aula?: string
          observacoes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aula_id_lab_fkey"
            columns: ["id_lab"]
            isOneToOne: false
            referencedRelation: "laboratorio"
            referencedColumns: ["id_lab"]
          },
          {
            foreignKeyName: "aula_id_turma_fkey"
            columns: ["id_turma"]
            isOneToOne: false
            referencedRelation: "turma"
            referencedColumns: ["id_turma"]
          },
        ]
      }
      aula_item: {
        Row: {
          id_aula: number
          id_item: number
          qtd_planejada: number
          qtd_usada: number
        }
        Insert: {
          id_aula: number
          id_item: number
          qtd_planejada?: number
          qtd_usada?: number
        }
        Update: {
          id_aula?: number
          id_item?: number
          qtd_planejada?: number
          qtd_usada?: number
        }
        Relationships: [
          {
            foreignKeyName: "aula_item_id_aula_fkey"
            columns: ["id_aula"]
            isOneToOne: false
            referencedRelation: "aula"
            referencedColumns: ["id_aula"]
          },
          {
            foreignKeyName: "aula_item_id_item_fkey"
            columns: ["id_item"]
            isOneToOne: false
            referencedRelation: "item_estoque"
            referencedColumns: ["id_item"]
          },
        ]
      }
      consumivel: {
        Row: {
          descartavel: boolean
          id_item: number
          tipo_consumivel: string | null
        }
        Insert: {
          descartavel?: boolean
          id_item: number
          tipo_consumivel?: string | null
        }
        Update: {
          descartavel?: boolean
          id_item?: number
          tipo_consumivel?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "consumivel_id_item_fkey"
            columns: ["id_item"]
            isOneToOne: true
            referencedRelation: "item_estoque"
            referencedColumns: ["id_item"]
          },
        ]
      }
      curso: {
        Row: {
          cor_hex: string | null
          id_curso: number
          nome: string
        }
        Insert: {
          cor_hex?: string | null
          id_curso?: number
          nome: string
        }
        Update: {
          cor_hex?: string | null
          id_curso?: number
          nome?: string
        }
        Relationships: []
      }
      disciplina: {
        Row: {
          cor_hex: string | null
          id_disciplina: number
          nome: string
          observacoes: string | null
        }
        Insert: {
          cor_hex?: string | null
          id_disciplina?: number
          nome: string
          observacoes?: string | null
        }
        Update: {
          cor_hex?: string | null
          id_disciplina?: number
          nome?: string
          observacoes?: string | null
        }
        Relationships: []
      }
      equipamento: {
        Row: {
          data_compra: string | null
          fabricante: string | null
          id_item: number
          modelo: string | null
          num_patrimonio: string
          status: string | null
        }
        Insert: {
          data_compra?: string | null
          fabricante?: string | null
          id_item: number
          modelo?: string | null
          num_patrimonio: string
          status?: string | null
        }
        Update: {
          data_compra?: string | null
          fabricante?: string | null
          id_item?: number
          modelo?: string | null
          num_patrimonio?: string
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "equipamento_id_item_fkey"
            columns: ["id_item"]
            isOneToOne: true
            referencedRelation: "item_estoque"
            referencedColumns: ["id_item"]
          },
        ]
      }
      estoque: {
        Row: {
          data_atualizacao: string
          id_estoque: number
          id_lab: number
        }
        Insert: {
          data_atualizacao?: string
          id_estoque?: number
          id_lab: number
        }
        Update: {
          data_atualizacao?: string
          id_estoque?: number
          id_lab?: number
        }
        Relationships: [
          {
            foreignKeyName: "estoque_id_lab_fkey"
            columns: ["id_lab"]
            isOneToOne: true
            referencedRelation: "laboratorio"
            referencedColumns: ["id_lab"]
          },
        ]
      }
      estoque_item: {
        Row: {
          id_estoque: number
          id_item: number
          quantidade_atual: number
        }
        Insert: {
          id_estoque: number
          id_item: number
          quantidade_atual?: number
        }
        Update: {
          id_estoque?: number
          id_item?: number
          quantidade_atual?: number
        }
        Relationships: [
          {
            foreignKeyName: "estoque_item_id_estoque_fkey"
            columns: ["id_estoque"]
            isOneToOne: false
            referencedRelation: "estoque"
            referencedColumns: ["id_estoque"]
          },
          {
            foreignKeyName: "estoque_item_id_item_fkey"
            columns: ["id_item"]
            isOneToOne: false
            referencedRelation: "item_estoque"
            referencedColumns: ["id_item"]
          },
        ]
      }
      gerencia: {
        Row: {
          ativo: boolean
          dt_fim: string | null
          dt_inicio: string
          id_lab: number
          id_tec: number
        }
        Insert: {
          ativo?: boolean
          dt_fim?: string | null
          dt_inicio: string
          id_lab: number
          id_tec: number
        }
        Update: {
          ativo?: boolean
          dt_fim?: string | null
          dt_inicio?: string
          id_lab?: number
          id_tec?: number
        }
        Relationships: [
          {
            foreignKeyName: "gerencia_id_lab_fkey"
            columns: ["id_lab"]
            isOneToOne: false
            referencedRelation: "laboratorio"
            referencedColumns: ["id_lab"]
          },
          {
            foreignKeyName: "gerencia_id_tec_fkey"
            columns: ["id_tec"]
            isOneToOne: false
            referencedRelation: "tecnico"
            referencedColumns: ["id_tec"]
          },
        ]
      }
      item_estoque: {
        Row: {
          id_tec_criador: number
          id_item: number
          nome_item: string
          observacoes: string | null
          tipo_controle: Database["public"]["Enums"]["tipo_controle_enum"]
          unidade_medida: string
        }
        Insert: {
          id_tec_criador?: number
          id_item?: number
          nome_item: string
          observacoes?: string | null
          tipo_controle: Database["public"]["Enums"]["tipo_controle_enum"]
          unidade_medida: string
        }
        Update: {
          id_tec_criador?: number
          id_item?: number
          nome_item?: string
          observacoes?: string | null
          tipo_controle?: Database["public"]["Enums"]["tipo_controle_enum"]
          unidade_medida?: string
        }
        Relationships: [
          {
            foreignKeyName: "item_estoque_id_tec_criador_fkey"
            columns: ["id_tec_criador"]
            isOneToOne: false
            referencedRelation: "tecnico"
            referencedColumns: ["id_tec"]
          },
        ]
      }
      lab_email: {
        Row: {
          email: string
          id_lab: number
        }
        Insert: {
          email: string
          id_lab: number
        }
        Update: {
          email?: string
          id_lab?: number
        }
        Relationships: [
          {
            foreignKeyName: "lab_email_id_lab_fkey"
            columns: ["id_lab"]
            isOneToOne: false
            referencedRelation: "laboratorio"
            referencedColumns: ["id_lab"]
          },
        ]
      }
      laboratorio: {
        Row: {
          id_lab: number
          id_tec_responsavel: number | null
          local_lab: string | null
          nome_lab: string
          ramal_lab: string | null
        }
        Insert: {
          id_lab?: number
          id_tec_responsavel?: number | null
          local_lab?: string | null
          nome_lab: string
          ramal_lab?: string | null
        }
        Update: {
          id_lab?: number
          id_tec_responsavel?: number | null
          local_lab?: string | null
          nome_lab?: string
          ramal_lab?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "laboratorio_id_tec_responsavel_fkey"
            columns: ["id_tec_responsavel"]
            isOneToOne: false
            referencedRelation: "tecnico"
            referencedColumns: ["id_tec"]
          },
        ]
      }
      matriz_curricular: {
        Row: {
          carga_horaria: number
          id_curso: number
          id_disciplina: number
          obrigatoria: boolean
          semestre: number
        }
        Insert: {
          carga_horaria: number
          id_curso: number
          id_disciplina: number
          obrigatoria?: boolean
          semestre: number
        }
        Update: {
          carga_horaria?: number
          id_curso?: number
          id_disciplina?: number
          obrigatoria?: boolean
          semestre?: number
        }
        Relationships: [
          {
            foreignKeyName: "matriz_curricular_id_curso_fkey"
            columns: ["id_curso"]
            isOneToOne: false
            referencedRelation: "curso"
            referencedColumns: ["id_curso"]
          },
          {
            foreignKeyName: "matriz_curricular_id_disciplina_fkey"
            columns: ["id_disciplina"]
            isOneToOne: false
            referencedRelation: "disciplina"
            referencedColumns: ["id_disciplina"]
          },
        ]
      }
      movimentacao_estoque: {
        Row: {
          data_movimentacao: string
          direcao_ajuste: string | null
          id_aula: number | null
          id_estoque: number
          id_item: number
          id_movimentacao: number
          id_tec: number
          observacao: string | null
          qtd_movimentacao: number
          tipo_movimentacao: Database["public"]["Enums"]["tipo_movimentacao_enum"]
        }
        Insert: {
          data_movimentacao?: string
          direcao_ajuste?: string | null
          id_aula?: number | null
          id_estoque: number
          id_item: number
          id_movimentacao?: number
          id_tec: number
          observacao?: string | null
          qtd_movimentacao: number
          tipo_movimentacao: Database["public"]["Enums"]["tipo_movimentacao_enum"]
        }
        Update: {
          data_movimentacao?: string
          direcao_ajuste?: string | null
          id_aula?: number | null
          id_estoque?: number
          id_item?: number
          id_movimentacao?: number
          id_tec?: number
          observacao?: string | null
          qtd_movimentacao?: number
          tipo_movimentacao?: Database["public"]["Enums"]["tipo_movimentacao_enum"]
        }
        Relationships: [
          {
            foreignKeyName: "fk_mov_estoque_item"
            columns: ["id_estoque", "id_item"]
            isOneToOne: false
            referencedRelation: "estoque_item"
            referencedColumns: ["id_estoque", "id_item"]
          },
          {
            foreignKeyName: "movimentacao_estoque_id_aula_fkey"
            columns: ["id_aula"]
            isOneToOne: false
            referencedRelation: "aula"
            referencedColumns: ["id_aula"]
          },
          {
            foreignKeyName: "movimentacao_estoque_id_tec_fkey"
            columns: ["id_tec"]
            isOneToOne: false
            referencedRelation: "tecnico"
            referencedColumns: ["id_tec"]
          },
        ]
      }
      professor: {
        Row: {
          email: string | null
          id_prof: number
          nome: string
        }
        Insert: {
          email?: string | null
          id_prof?: number
          nome: string
        }
        Update: {
          email?: string | null
          id_prof?: number
          nome?: string
        }
        Relationships: []
      }
      professor_telefone: {
        Row: {
          id_prof: number
          telefone: string
        }
        Insert: {
          id_prof: number
          telefone: string
        }
        Update: {
          id_prof?: number
          telefone?: string
        }
        Relationships: [
          {
            foreignKeyName: "professor_telefone_id_prof_fkey"
            columns: ["id_prof"]
            isOneToOne: false
            referencedRelation: "professor"
            referencedColumns: ["id_prof"]
          },
        ]
      }
      reagente: {
        Row: {
          cas: string | null
          data_validade: string
          forma_fisica: string | null
          id_item: number
          ncm: string | null
          risco: string | null
        }
        Insert: {
          cas?: string | null
          data_validade: string
          forma_fisica?: string | null
          id_item: number
          ncm?: string | null
          risco?: string | null
        }
        Update: {
          cas?: string | null
          data_validade?: string
          forma_fisica?: string | null
          id_item?: number
          ncm?: string | null
          risco?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reagente_id_item_fkey"
            columns: ["id_item"]
            isOneToOne: true
            referencedRelation: "item_estoque"
            referencedColumns: ["id_item"]
          },
        ]
      }
      tecnico: {
        Row: {
          ativo: boolean
          auth_user_id: string | null
          created_at: string
          id_tec: number
          is_admin: boolean
          nome_tec: string
        }
        Insert: {
          ativo?: boolean
          auth_user_id?: string | null
          created_at?: string
          id_tec?: number
          is_admin?: boolean
          nome_tec: string
        }
        Update: {
          ativo?: boolean
          auth_user_id?: string | null
          created_at?: string
          id_tec?: number
          is_admin?: boolean
          nome_tec?: string
        }
        Relationships: []
      }
      tecnico_email: {
        Row: {
          email: string
          id_tec: number
        }
        Insert: {
          email: string
          id_tec: number
        }
        Update: {
          email?: string
          id_tec?: number
        }
        Relationships: [
          {
            foreignKeyName: "tecnico_email_id_tec_fkey"
            columns: ["id_tec"]
            isOneToOne: false
            referencedRelation: "tecnico"
            referencedColumns: ["id_tec"]
          },
        ]
      }
      tecnico_telefone: {
        Row: {
          id_tec: number
          telefone: string
        }
        Insert: {
          id_tec: number
          telefone: string
        }
        Update: {
          id_tec?: number
          telefone?: string
        }
        Relationships: [
          {
            foreignKeyName: "tecnico_telefone_id_tec_fkey"
            columns: ["id_tec"]
            isOneToOne: false
            referencedRelation: "tecnico"
            referencedColumns: ["id_tec"]
          },
        ]
      }
      turma: {
        Row: {
          ano: number
          codigo_turma: string
          cor_hex: string
          id_curso: number
          id_disciplina: number
          id_turma: number
          semestre_letivo: number
          turno: string | null
        }
        Insert: {
          ano: number
          codigo_turma?: string
          cor_hex?: string
          id_curso: number
          id_disciplina: number
          id_turma?: number
          semestre_letivo: number
          turno?: string | null
        }
        Update: {
          ano?: number
          codigo_turma?: string
          cor_hex?: string
          id_curso?: number
          id_disciplina?: number
          id_turma?: number
          semestre_letivo?: number
          turno?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "turma_id_curso_fkey"
            columns: ["id_curso"]
            isOneToOne: false
            referencedRelation: "curso"
            referencedColumns: ["id_curso"]
          },
          {
            foreignKeyName: "turma_id_disciplina_fkey"
            columns: ["id_disciplina"]
            isOneToOne: false
            referencedRelation: "disciplina"
            referencedColumns: ["id_disciplina"]
          },
        ]
      }
      turma_professor: {
        Row: {
          id_prof: number
          id_turma: number
          papel: string | null
        }
        Insert: {
          id_prof: number
          id_turma: number
          papel?: string | null
        }
        Update: {
          id_prof?: number
          id_turma?: number
          papel?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "turma_professor_id_prof_fkey"
            columns: ["id_prof"]
            isOneToOne: false
            referencedRelation: "professor"
            referencedColumns: ["id_prof"]
          },
          {
            foreignKeyName: "turma_professor_id_turma_fkey"
            columns: ["id_turma"]
            isOneToOne: false
            referencedRelation: "turma"
            referencedColumns: ["id_turma"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_item_estoque_full: {
        Args: {
          p_cas?: string
          p_data_compra?: string
          p_data_validade?: string
          p_descartavel?: boolean
          p_fabricante?: string
          p_forma_fisica?: string
          p_modelo?: string
          p_ncm?: string
          p_nome_item: string
          p_num_patrimonio?: string
          p_risco?: string
          p_status?: string
          p_tipo_consumivel?: string
          p_tipo_controle: Database["public"]["Enums"]["tipo_controle_enum"]
          p_unidade_medida: string
        }
        Returns: number
      }
      is_active_tecnico: { Args: { p_user_id?: string }; Returns: boolean }
      register_stock_movement: {
        Args: {
          p_direcao_ajuste?: string
          p_id_aula?: number
          p_id_item: number
          p_id_lab: number
          p_observacao?: string
          p_qtd: number
          p_tipo_movimentacao: Database["public"]["Enums"]["tipo_movimentacao_enum"]
        }
        Returns: number
      }
    }
    Enums: {
      tipo_controle_enum: "A" | "B" | "C"
      tipo_movimentacao_enum: "E" | "S" | "A"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      tipo_controle_enum: ["A", "B", "C"],
      tipo_movimentacao_enum: ["E", "S", "A"],
    },
  },
} as const
