/* Aba "Planos": registro das vendas por plano, com despesa e lucro calculado (venda − despesa).
   Valores guardados em centavos (inteiros) para não acumular erro de arredondamento. */
(function () {
  'use strict';

  var K_VENDAS = 'denise_vendas_v1';
  var PLANOS = {
    saude: 'Plano de saúde', dental: 'Plano dental', vida: 'Seguro de vida', auto: 'Seguro auto',
    viagem: 'Seguro viagem', pet: 'Plano pet', outro: 'Outro'
  };

  window.PainelPlanos = { iniciar: iniciar };

  var fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  function reais(c) { return fmt.format((c || 0) / 100); }
  function centavos(txt) { // "R$ 1.234,56" → 123456; só dígitos contam, os dois últimos são centavos
    var d = String(txt || '').replace(/\D/g, '').slice(0, 11);
    return d ? parseInt(d, 10) : 0;
  }
  function inteiro(v) { v = Math.round(Number(v)); return isFinite(v) && v >= 0 ? v : 0; }

  function iniciar(ctx) {
    var h = ctx.h, $ = ctx.$;
    var vendas = [], editando = null, filtro = '';

    function carregar() {
      var l = ctx.lerJSON(K_VENDAS, []);
      vendas = (Array.isArray(l) ? l : []).map(function (v) {
        var d = new Date(v && v.criadoEm);
        return {
          id: String(v.id || ctx.uid()).slice(0, 40), plano: PLANOS[v.plano] ? v.plano : 'outro',
          venda: inteiro(v.venda), despesa: inteiro(v.despesa), criadoEm: isNaN(d) ? new Date().toISOString() : d.toISOString()
        };
      });
    }
    function salvar() { if (!ctx.gravar(K_VENDAS, vendas)) ctx.aviso('Não foi possível salvar neste navegador.'); }
    function lucro(v) { return v.venda - v.despesa; }
    function ehExemplo(v) { return /^exemplo-/.test(v.id); }
    function sinal(el, c) { el.classList.toggle('negativo', c < 0); }

    /* ---------- Campos de dinheiro: digita só números, formata em R$ ---------- */
    var campoVenda = $('pl-venda'), campoDesp = $('pl-despesa'), saida = $('pl-lucro');
    function mascarar(e) {
      var c = centavos(e.target.value);
      e.target.value = c ? reais(c) : '';
      atualizarLucro();
    }
    function atualizarLucro() {
      var l = centavos(campoVenda.value) - centavos(campoDesp.value);
      saida.textContent = reais(l); sinal(saida, l);
    }
    [campoVenda, campoDesp].forEach(function (c) { c.addEventListener('input', mascarar); });

    var sel = $('pl-plano'), fil = $('pl-filtro');
    sel.appendChild(h('option', { value: '' }, 'Escolha o plano'));
    fil.appendChild(h('option', { value: '' }, 'Todos os planos'));
    Object.keys(PLANOS).forEach(function (k) {
      sel.appendChild(h('option', { value: k }, PLANOS[k]));
      fil.appendChild(h('option', { value: k }, PLANOS[k]));
    });
    fil.addEventListener('change', function () { filtro = fil.value; renderLista(); });

    /* ---------- Formulário ---------- */
    function limparForm() {
      editando = null; $('pl-form').reset(); $('pl-erro').textContent = '';
      $('pl-salvar').textContent = 'Registrar venda'; $('pl-cancelar').hidden = true;
      $('h-pl-form').textContent = 'Registrar venda';
      atualizarLucro(); renderLista();
    }
    function editar(v) {
      editando = v.id; sel.value = v.plano;
      campoVenda.value = reais(v.venda); campoDesp.value = v.despesa ? reais(v.despesa) : '';
      $('pl-salvar').textContent = 'Salvar alteração'; $('pl-cancelar').hidden = false;
      $('h-pl-form').textContent = 'Editar venda';
      $('pl-erro').textContent = ''; atualizarLucro(); renderLista();
      $('pl-form').scrollIntoView({ behavior: 'smooth', block: 'center' }); sel.focus({ preventScroll: true });
    }
    $('pl-cancelar').addEventListener('click', limparForm);
    $('pl-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var erro = $('pl-erro'), venda = centavos(campoVenda.value), despesa = centavos(campoDesp.value);
      erro.textContent = '';
      if (!sel.value) { erro.textContent = 'Escolha o plano.'; sel.focus(); return; }
      if (!venda) { erro.textContent = 'Informe o valor da venda.'; campoVenda.focus(); return; }
      if (editando) {
        vendas.forEach(function (v) { if (v.id === editando) { v.plano = sel.value; v.venda = venda; v.despesa = despesa; } });
        ctx.aviso('Venda atualizada.');
      } else {
        vendas.push({ id: ctx.uid(), plano: sel.value, venda: venda, despesa: despesa, criadoEm: new Date().toISOString() });
        ctx.aviso('Venda registrada.');
      }
      salvar(); limparForm(); render(); sel.focus();
    });

    /* ---------- Totais ---------- */
    function totais(lista) {
      return lista.reduce(function (t, v) { t.venda += v.venda; t.despesa += v.despesa; return t; }, { venda: 0, despesa: 0 });
    }
    function renderTotais() {
      var t = totais(vendas), l = t.venda - t.despesa;
      $('pl-tot-venda').textContent = reais(t.venda);
      $('pl-tot-despesa').textContent = reais(t.despesa);
      $('pl-tot-lucro').textContent = reais(l); sinal($('pl-tot-lucro'), l);
      $('pl-margem').textContent = t.venda ? 'margem de ' + Math.round(l / t.venda * 100) + '%' : '';
      $('pl-sub').textContent = vendas.length
        ? vendas.length + (vendas.length === 1 ? ' venda registrada' : ' vendas registradas')
        : 'Registre cada plano vendido para acompanhar quanto sobra de lucro.';
      $('pl-apagar-exemplos').hidden = !vendas.some(ehExemplo);
    }

    /* ---------- Lista ---------- */
    function linha(v) {
      var nome = PLANOS[v.plano], l = lucro(v);
      var data = new Date(v.criadoEm).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
      return h('div', { class: 'venda' + (v.id === editando ? ' venda--editando' : ''), 'data-id': v.id },
        h('div', { class: 'venda__plano' }, h('b', {}, nome), h('span', {}, data + (ehExemplo(v) ? ' · exemplo' : ''))),
        h('div', { class: 'venda__num' }, h('span', { class: 'venda__rot' }, 'Venda'), reais(v.venda)),
        h('div', { class: 'venda__num venda__num--desp' }, h('span', { class: 'venda__rot' }, 'Despesa'), v.despesa ? '−\u00a0' + reais(v.despesa) : '—'),
        h('div', { class: 'venda__num venda__num--lucro' + (l < 0 ? ' negativo' : '') }, h('span', { class: 'venda__rot' }, 'Lucro'), reais(l)),
        h('div', { class: 'venda__acoes' },
          h('button', { class: 'btn btn--fantasma btn--mini', type: 'button', 'aria-label': 'Editar venda de ' + nome + ' de ' + data, onclick: function () { editar(v); } }, 'Editar'),
          h('button', { class: 'btn btn--perigo btn--mini', type: 'button', 'aria-label': 'Excluir venda de ' + nome + ' de ' + data, onclick: function () {
            if (!confirm('Excluir esta venda de ' + nome + '? Isso não pode ser desfeito.')) return;
            vendas = vendas.filter(function (x) { return x.id !== v.id; });
            if (editando === v.id) limparForm();
            salvar(); render();
          } }, 'Excluir')));
    }
    function renderLista() {
      var alvo = $('pl-lista'); alvo.textContent = '';
      var lista = vendas.filter(function (v) { return !filtro || v.plano === filtro; })
        .sort(function (a, b) { return a.criadoEm < b.criadoEm ? 1 : -1; });
      var t = totais(lista);
      $('pl-total-lista').textContent = filtro && lista.length
        ? lista.length + ' de ' + vendas.length + ' · lucro ' + reais(t.venda - t.despesa)
        : '';
      if (!lista.length) {
        alvo.appendChild(h('div', { class: 'vazio' },
          h('h2', {}, vendas.length ? 'Nenhuma venda deste plano' : 'Nenhuma venda ainda'),
          h('p', {}, vendas.length ? 'Escolha outro plano no filtro para ver as demais.' : 'Use o formulário acima para registrar a primeira. Para ver a tela preenchida, abra “Mais ações” e use “Carregar exemplos”.')));
        return;
      }
      lista.forEach(function (v) { alvo.appendChild(linha(v)); });
    }

    /* ---------- Lucro por plano ---------- */
    function renderPorPlano() {
      var alvo = $('pl-por-plano'); alvo.textContent = '';
      var por = {};
      vendas.forEach(function (v) {
        var p = por[v.plano] || (por[v.plano] = { n: 0, venda: 0, despesa: 0 });
        p.n++; p.venda += v.venda; p.despesa += v.despesa;
      });
      var chaves = Object.keys(por).sort(function (a, b) { return (por[b].venda - por[b].despesa) - (por[a].venda - por[a].despesa); });
      if (!chaves.length) { alvo.appendChild(h('p', { class: 'sem-dados' }, 'Aparece aqui quando houver vendas.')); return; }
      var maior = Math.max.apply(null, chaves.map(function (k) { return Math.max(por[k].venda - por[k].despesa, 0); })) || 1;
      chaves.forEach(function (k) {
        var p = por[k], l = p.venda - p.despesa;
        alvo.appendChild(h('div', { class: 'barra-linha' },
          h('span', { class: 'rot' }, PLANOS[k]),
          h('span', { class: 'val' + (l < 0 ? ' negativo' : '') }, reais(l), h('small', {}, p.n + (p.n === 1 ? ' venda' : ' vendas') + ' · ' + reais(p.venda) + ' vendidos')),
          h('div', { class: 'trilho', 'aria-hidden': 'true' }, h('i', { style: '--p:' + Math.max(l, 0) / maior * 100 + '%' }))));
      });
    }

    function render() { renderTotais(); renderLista(); renderPorPlano(); }

    /* ---------- Mais ações ---------- */
    $('pl-csv').addEventListener('click', function () {
      if (!vendas.length) { ctx.aviso('Nenhuma venda para exportar.'); return; }
      var cab = ['Data', 'Plano', 'Valor da venda', 'Despesa', 'Lucro'];
      var num = function (c) { return (c / 100).toFixed(2).replace('.', ','); };
      var linhas = vendas.slice().sort(function (a, b) { return a.criadoEm < b.criadoEm ? -1 : 1; }).map(function (v) {
        return [new Date(v.criadoEm).toLocaleDateString('pt-BR'), PLANOS[v.plano], num(v.venda), num(v.despesa), num(lucro(v))].map(ctx.celula).join(';');
      });
      ctx.baixar('vendas-planos-denise.csv', 'text/csv;charset=utf-8', '﻿' + [cab.map(ctx.celula).join(';')].concat(linhas).join('\r\n'));
    });
    $('pl-exemplos').addEventListener('click', function () {
      var dia = 86400000, agora = Date.now(), base = [
        ['saude', 89000, 31000, 1], ['pet', 12900, 3500, 3], ['vida', 45000, 9000, 6],
        ['auto', 240000, 168000, 11], ['dental', 6990, 2100, 15], ['saude', 152000, 61000, 22], ['viagem', 31500, 34000, 27]
      ];
      var ids = {}; vendas.forEach(function (v) { ids[v.id] = true; });
      var n = 0;
      base.forEach(function (b, i) {
        var id = 'exemplo-' + i; if (ids[id]) return;
        vendas.push({ id: id, plano: b[0], venda: b[1], despesa: b[2], criadoEm: new Date(agora - b[3] * dia).toISOString() }); n++;
      });
      salvar(); render(); ctx.aviso(n ? 'Exemplos carregados. Eles aparecem marcados como exemplo.' : 'Os exemplos já estão na lista.');
    });
    $('pl-apagar-exemplos').addEventListener('click', function () {
      vendas = vendas.filter(function (v) { return !ehExemplo(v); }); if (editando && /^exemplo-/.test(editando)) limparForm(); salvar(); render();
    });
    $('pl-limpar').addEventListener('click', function () {
      if (!vendas.length) return;
      if (!confirm('Apagar TODAS as vendas registradas? Exporte para planilha antes. Isso não pode ser desfeito.')) return;
      vendas = []; limparForm(); salvar(); render();
    });

    carregar(); atualizarLucro(); render();
    return { render: render };
  }
})();
