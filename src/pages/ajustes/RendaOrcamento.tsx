import { useState } from 'react';
import { Pagina } from '../../components/layout/Pagina';
import { useAvisos } from '../../components/ui/Avisos';
import { CampoValorLinha } from '../../components/ui/CampoValorLinha';
import { Segmentado } from '../../components/ui/Segmentado';
import { definirInicioSemana, definirRendaPrevista, definirReservaSeguranca, restaurarAjustes, type EstadoAjustes } from '../../db/ajustes';
import { db } from '../../db/db';
import type { Config } from '../../db/tipos';
import { useConfig } from '../../hooks/useConfig';

const OPCOES_SEMANA = [
  { valor: '0', rotulo: 'Domingo' },
  { valor: '1', rotulo: 'Segunda' },
];

export default function RendaOrcamento() {
  const config = useConfig();
  return (
    <Pagina titulo="Renda e orçamento" voltar>
      {config && (
        // Remonta ao salvar ou desfazer: o formulário mostra sempre o que está gravado.
        <Formulario key={`${config.rendaMensalPrevistaCentavos}|${config.reservaSegurancaCentavos}|${config.inicioSemana}`} config={config} />
      )}
    </Pagina>
  );
}

function Formulario({ config }: { config: Config }) {
  const { mostrar } = useAvisos();
  const [renda, setRenda] = useState(config.rendaMensalPrevistaCentavos);
  const [reserva, setReserva] = useState(config.reservaSegurancaCentavos);
  const [inicioSemana, setInicioSemana] = useState(config.inicioSemana === 0 ? 0 : 1);
  const [salvando, setSalvando] = useState(false);

  const mudouRenda = renda !== config.rendaMensalPrevistaCentavos;
  const mudouReserva = reserva !== config.reservaSegurancaCentavos;
  const mudouSemana = inicioSemana !== config.inicioSemana;

  async function salvar() {
    setSalvando(true);
    const anterior: EstadoAjustes = {};
    const semanaAntes = config.inicioSemana;
    try {
      if (mudouRenda) Object.assign(anterior, await definirRendaPrevista(db, renda));
      if (mudouReserva) Object.assign(anterior, await definirReservaSeguranca(db, reserva));
      if (mudouSemana) await definirInicioSemana(db, inicioSemana);
    } finally {
      setSalvando(false);
    }
    mostrar({
      mensagem: 'Ajustes salvos',
      duracaoMs: 4000,
      acao: {
        rotulo: 'Desfazer',
        executar: async () => {
          await restaurarAjustes(db, anterior);
          await definirInicioSemana(db, semanaAntes);
        },
      },
    });
  }

  return (
    <>
      <div className="grupo">
        <CampoValorLinha rotulo="Renda mensal prevista" valorCentavos={renda} onChange={setRenda} />
        <CampoValorLinha rotulo="Reserva de segurança" valorCentavos={reserva} onChange={setReserva} />
      </div>
      <div className="mt-2 flex flex-col gap-2 px-4 text-nota text-texto-suave">
        <p>A renda prevista entra na conta do ciclo enquanto o salário não é lançado.</p>
        <p>A reserva de segurança fica de fora do que você pode gastar, para um imprevisto do ciclo não virar estouro.</p>
        <p>Mudanças valem a partir do ciclo atual. Os ciclos que já passaram não mudam.</p>
      </div>

      <div className="mt-7">
        <Segmentado
          rotulo="A semana começa no"
          nome="inicio-semana"
          opcoes={OPCOES_SEMANA}
          valor={String(inicioSemana)}
          onChange={(v) => setInicioSemana(Number(v))}
        />
      </div>

      <button
        type="button"
        disabled={salvando || !(mudouRenda || mudouReserva || mudouSemana)}
        onClick={() => void salvar()}
        className="mt-8 min-h-[54px] w-full rounded-full bg-marca text-corpo font-semibold text-sobre-marca transition-opacity active:opacity-80 disabled:opacity-40"
      >
        Salvar
      </button>
    </>
  );
}
