export type ProductCategory = 'lavanderia' | 'cozinha' | 'diluidores';
export type MaintenanceKind = 'preventiva' | 'corretiva';
export type DocumentType = 'cpf' | 'cnpj';

export interface Client {
  id: string;
  code: string; // CL1, CL2... (automático; '' quando o banco ainda não tem o código)
  name: string; // nome / razão social
  documentType: DocumentType; // 'cpf' ou 'cnpj'
  document: string; // CPF ou CNPJ (com máscara)
  registeredAt: string; // data de cadastro AAAA-MM-DD
  contact: string; // pessoa responsável
  phone: string;
  email: string;
  cep: string;
  address: string;
  number: string;
  district: string;
  city: string;
  state: string;
  notes: string;
}
export type ClientInput = Omit<Client, 'id' | 'code'>;

export interface Product {
  id: string;
  category: ProductCategory;
  name: string;
  description: string;
  notes: string;
  image: string; // data URL (vazio = sem imagem)
  registeredAt: string; // data de cadastro AAAA-MM-DD
}
export type ProductInput = Omit<Product, 'id'>;

export interface MaintenanceItem {
  productId: string;
  productName: string; // guardado para o histórico continuar legível se o produto for excluído
}

export interface Maintenance {
  id: string;
  code: string; // PR1, PR2... (preventiva; '' quando o banco ainda não tem o código)
  kind: MaintenanceKind;
  date: string; // AAAA-MM-DD
  time: string; // HH:MM (só na corretiva; gravada pelo servidor) ou ''
  clientId: string;
  preventiveId: string; // corretiva: preventiva de origem ('' se não houver)
  service: string; // corretiva: serviço executado
  items: MaintenanceItem[];
  nextDate: string; // AAAA-MM-DD ou '' quando não houver
  photos: string[]; // fotos (data URL)
  createdByName: string; // quem registrou
}

// Ordem de serviço
// Aberta = só cadastrada, com o problema relatado (serviço executado vazio).
// Executada = serviço executado preenchido (aí gera o PDF e some do sininho).
export type ServiceOrderStatus = 'aberta' | 'executada';

export function serviceOrderStatus(order: { service: string }): ServiceOrderStatus {
  return order.service.trim() ? 'executada' : 'aberta';
}

export interface ServiceOrder {
  id: string;
  code: string; // OS1, OS2... (automático; '' quando o banco ainda não tem o código)
  clientId: string;
  date: string; // AAAA-MM-DD
  time: string; // HH:MM
  reportedProblem: string; // problema relatado pelo cliente
  service: string; // serviço executado
  photos: string[]; // fotos (data URL)
  footerName: string; // nome fantasia do administrador, guardado no dia da ordem
  footerAddress: string; // endereço da empresa, guardado no dia da ordem
  createdByName: string;
}

export interface NewServiceOrderInput {
  clientId: string;
  date: string;
  time: string;
  reportedProblem: string;
  service: string; // vazio = ordem aberta, só cadastrada; preenchido = já executada
  photos: string[];
}

// Para executar uma ordem aberta depois: preencher o serviço executado
export interface ExecuteServiceOrderInput {
  service: string;
  photos: string[];
}

// Nome fantasia e endereço da empresa (rodapé dos documentos)
export interface CompanyFooter {
  name: string;
  address: string;
  phone: string;
}

// Preventiva (somente administrador)
export interface NewMaintenanceInput {
  kind: MaintenanceKind;
  date: string;
  clientId: string;
  items: { productId: string }[];
  nextDate: string;
  photos: string[];
}

// Corretiva: a data e a hora são gravadas pelo servidor
export interface NewCorretivaInput {
  preventiveId: string;
  service: string;
  photos: string[];
}

// ---------- Empresa e usuários ----------
export type Role = 'admin' | 'vendedor';

// Dados da empresa (preenchidos pelo administrador no cadastro)
export interface CompanyInput {
  legalName: string; // razão social
  tradeName: string; // nome fantasia
  cnpj: string; // com máscara
  stateReg: string; // inscrição estadual
  contact: string; // responsável
  phone: string;
  email: string;
  cep: string;
  address: string;
  number: string;
  district: string;
  city: string;
  state: string;
}

// Dados pessoais (administrador ou vendedor)
export interface PersonInput {
  username: string; // usuário para entrar
  fullName: string;
  photo: string; // data URL (vazio = sem foto)
  cpf: string; // com máscara
  phone: string;
  email: string;
  cep: string;
  address: string;
  number: string;
  district: string;
  city: string;
  state: string;
}

export interface Profile extends PersonInput {
  id: string;
  role: Role;
  companyId: string;
}
