import {
  BookOpen,
  BriefcaseBusiness,
  Bus,
  CircleDashed,
  Coins,
  Gamepad2,
  Gift,
  House,
  Laptop,
  Lightbulb,
  Package,
  PawPrint,
  Pill,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Tv,
  Undo2,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import { ehChaveIcone, type ChaveIcone } from '../db/icones';

const DESENHOS: Record<ChaveIcone, LucideIcon> = {
  casa: House,
  carrinho: ShoppingCart,
  talheres: Utensils,
  onibus: Bus,
  remedio: Pill,
  livro: BookOpen,
  controle: Gamepad2,
  tv: Tv,
  sacola: ShoppingBag,
  lampada: Lightbulb,
  pata: PawPrint,
  presente: Gift,
  recibo: Receipt,
  caixa: Package,
  maleta: BriefcaseBusiness,
  notebook: Laptop,
  grafico: TrendingUp,
  devolver: Undo2,
  moedas: Coins,
};

interface Props {
  /** Chave salva em `Categoria.icone`; desconhecida vira um círculo tracejado. */
  icone: string | undefined;
  tamanho?: number;
  className?: string;
}

/** Ícone de traço fino de uma categoria (decorativo: o nome da categoria vem junto). */
export function IconeCategoria({ icone, tamanho = 18, className }: Props) {
  const Desenho = icone && ehChaveIcone(icone) ? DESENHOS[icone] : CircleDashed;
  return <Desenho size={tamanho} strokeWidth={1.75} aria-hidden="true" className={className} />;
}
