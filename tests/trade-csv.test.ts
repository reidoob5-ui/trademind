import assert from "node:assert/strict";
import test from "node:test";
import { parseTradeCsv } from "../shared/trade-csv";

test("importa CSV separado por ponto e vírgula e normaliza moeda decimal", () => {
  const trades = parseTradeCsv("Data;Hora;Entrada;Resultado (USD)\r\n11/12/2026;9:05;2,50;1.234,56\r\n11/12/2026;09:10;3,00;-4,25");
  assert.deepEqual(trades, [
    { date: "2026-12-11", time: "09:05", stake: 2.5, pnl: 1234.56 },
    { date: "2026-12-11", time: "09:10", stake: 3, pnl: -4.25 },
  ]);
});

test("importa CSV com vírgula entre aspas e cabeçalho P&L", () => {
  const trades = parseTradeCsv('date,time,stake,P&L\r\n2026-12-11,14:20,"1,50","-0,75"');
  assert.deepEqual(trades, [{ date: "2026-12-11", time: "14:20", stake: 1.5, pnl: -0.75 }]);
});

test("rejeita cabeçalhos ausentes, datas inválidas e PnL não numérico", () => {
  assert.throws(() => parseTradeCsv("hora,resultado\n12:00,2"), /Data e Resultado/);
  assert.throws(() => parseTradeCsv("data,pnl\n31/02/2026,1"), /data ou hora/);
  assert.throws(() => parseTradeCsv("data,pnl\n2026-12-11,win"), /resultado numérico/);
});

test("rejeita CSV malformado em vez de guardar linhas parciais", () => {
  assert.throws(() => parseTradeCsv('data,pnl\n2026-12-11,"1'), /aspas sem par/);
});
