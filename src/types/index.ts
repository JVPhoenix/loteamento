import type { ContractRules } from "@/utils/contract";

export enum PageSelector {
  Home = "/",
  Lotes = "/#lotes",
  Contact = "/#contato",
  Photos = "/fotos",
  Login = "/login",
  ClientArea = "/cliente",
  Admin = "/admin",
  AdminClients = "/admin/clientes",
  AdminLotes = "/admin/lotes",
  AdminSale = "/admin/nova-venda",
  AdminExpenses = "/admin/custos",
  AdminSimulations = "/admin/simulacoes",
  AdminTeam = "/admin/equipe",
  AdminContract = "/admin/contrato",
  AdminProfile = "/admin/perfil",
}

export interface LotesDataInterface {
  id: string;
  value: number;
  label: string;
  price: number;
  size: string;
  phase: number;
  situation: string;
  street?: string | null; // só a equipe recebe
  reservedBy?: string | null;
  reservedFor?: string | null;
  reservedForContact?: string | null;
  reservedDate?: string | null;
}

export enum LotesStatus {
  Free = "livre",
  Blocked = "bloqueado",
  Sold = "vendido",
}

export interface ReceiptInterface {
  date: string;
  amount: number;
  fee: number;
  installments: number;
  balanceChange: number;
  registeredBy: string;
}

export interface ContractDetails {
  nationality?: string | null;
  job?: string | null;
  document?: string | null;
  street?: string | null;
  secondName?: string | null;
  secondDetails?: string | null;
}

export interface ClientsDataInterface {
  id: string;
  name: string;
  cpf: string;
  birth: string;
  address: string;
  phone: string;
  digitalContract: string;
  digitalSettlement?: string | null; // só a equipe recebe
  contractNumber: string;
  phase: number;
  lote: string;
  dimension: string;
  price: number;
  entrance?: number;
  plan: number;
  startDate: string;
  paymentList: string[];
  obs?: string;
  standard: boolean;
  status: boolean;
  rules?: ContractRules | null;
  receipts: ReceiptInterface[];
  details?: ContractDetails | null; // só a equipe recebe
}

export interface PhotosDataInterface {
  id: string;
  value: number;
  url: string;
  type: string;
  phase: number;
  width?: number;
  height?: number;
}

export enum UserRoles {
  Admins = "Administrador",
  Employee = "Funcionário",
  Sales = "Vendas",
  Users = "Usuário",
}
