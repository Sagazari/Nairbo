/* Gerenciamento de Chaves API e documentação da API REST. */
(function () {
  const { h, icon, toast, api } = UI;
  const P = (window.Pages = window.Pages || {});
  const esc = (value) => String(value ?? '');
  const date = (value) => value ? new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'Nunca utilizada';
  const copy = async (value) => {
    try { await navigator.clipboard.writeText(value); toast('Copiado para a área de transferência.'); }
    catch { toast('Não consegui copiar automaticamente. Selecione e copie o texto.', { error: true }); }
  };

  P['api-keys'] = async () => {
    const root = h('div', { class: 'page narrow-page api-keys-page' });
    const header = h('div', { class: 'page-head' }, h('div', {}, h('h1', { text: 'Chaves API' }), h('p', { class: 'muted', text: 'Conecte lojas, aplicativos e sistemas externos à sua conta Nairbo.' })));
    const notice = h('div', { class: 'callout', text: 'A chave permite ler e sincronizar os dados estruturados da sua conta, além de operar lançamentos financeiros. Trate-a como uma senha: use somente no servidor e revogue se suspeitar de vazamento.' });
    const name = h('input', { class: 'input', type: 'text', maxlength: 50, minlength: 2, required: true, placeholder: 'Ex.: Minha loja virtual', autocomplete: 'off' });
    const createButton = h('button', { class: 'btn btn-primary', type: 'submit' }, icon('plus'), ' Criar chave API');
    const form = h('form', { class: 'panel api-key-form' }, h('div', { class: 'set-head' }, h('h2', { text: 'Criar uma nova chave' }), h('p', { class: 'muted', text: 'Escolha um nome para identificar onde ela será utilizada.' })), h('label', { class: 'field' }, h('span', { text: 'Nome da chave' }), name), createButton);
    const secretBox = h('section', { class: 'panel api-key-secret', hidden: true });
    const listBox = h('section', { class: 'panel api-key-list' });
    const docs = h('section', { class: 'panel api-key-docs' },
      h('div', { class: 'set-head' }, h('h2', { text: 'Comece a integrar' }), h('p', { class: 'muted', text: 'Conecte seu sistema aos dados da Nairbo: consulte e sincronize finanças, tarefas, notas, projetos, equipe e outros registros estruturados.' })),
      h('p', { class: 'muted', text: 'Consultar todos os dados estruturados da conta:' }),
      h('pre', { class: 'api-code', text: 'GET ' + location.origin + '/api/v1/data\\nAuthorization: Bearer nb_SUA_API_KEY' }),
      h('p', { class: 'muted', text: 'Sincronizar os dados (envie a revisão atual para evitar sobrescrever alterações recentes):' }),
      h('pre', { class: 'api-code', text: 'PUT ' + location.origin + '/api/v1/data\\nAuthorization: Bearer nb_SUA_API_KEY\\nContent-Type: application/json\\n\\n{ "baseRev": 12, "data": { ... } }' }),
      h('p', { class: 'muted', text: 'Endpoints financeiros específicos:' }),
      h('pre', { class: 'api-code', text: 'POST ' + location.origin + '/api/v1/transactions\nAuthorization: Bearer nb_SUA_API_KEY\nContent-Type: application/json' }),
      h('p', { class: 'muted', text: 'Exemplo de corpo JSON:' }),
      h('pre', { class: 'api-code', text: JSON.stringify({ type: 'income', description: 'Venda de produto', amount: 149.90, category: 'Vendas', external_id: 'pedido_1024' }, null, 2) }),
      h('p', { class: 'hint', text: 'amount é informado em reais. external_id evita registrar a mesma venda duas vezes. Se wallet_id não for informado, a primeira carteira ativa será utilizada.' }),
      h('p', {}, h('a', { class: 'btn btn-secondary', href: '/docs', target: '_blank', rel: 'noopener' }, icon('file'), ' Abrir documentação completa da API')),
      h('p', { class: 'muted', text: 'A integração deve ser feita no servidor da loja, depois de confirmar o pagamento. Não coloque sua API Key em JavaScript público.' })
    );

    async function refreshList() {
      const result = await api('GET', '/api/keys');
      const items = result.keys || [];
      listBox.replaceChildren(h('div', { class: 'set-head' }, h('h2', { text: 'Suas chaves' }), h('p', { class: 'muted', text: items.length ? 'As chaves são exibidas parcialmente. O segredo completo só aparece no momento da criação.' : 'Você ainda não criou nenhuma chave API.' })));
      if (!items.length) return;
      const rows = h('ul', { class: 'rows' });
      for (const item of items) {
        const state = item.active ? 'Ativa' : 'Revogada';
        const meta = h('div', { class: 'row-main grow' }, h('b', { text: esc(item.name) }), h('span', { class: 'muted', text: 'nb_•••••••••••• · Criada em ' + date(item.createdAt) }), h('span', { class: 'muted', text: 'Último uso: ' + date(item.lastUsedAt) }));
        const controls = h('div', { class: 'row-end' }, h('span', { class: 'tag ' + (item.active ? 'pos' : ''), text: state }));
        if (item.active) controls.append(h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: async () => {
          if (!window.confirm('Revogar a chave "' + item.name + '"? As integrações que usam essa chave deixarão de funcionar.')) return;
          try { await api('DELETE', '/api/keys/' + item.id); toast('Chave API revogada.'); await refreshList(); }
          catch (error) { toast(error.message || 'Não consegui revogar a chave.', { error: true }); }
        } }, icon('trash'), ' Revogar'));
        rows.append(h('li', { class: 'row-line' }, meta, controls));
      }
      listBox.append(rows);
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      createButton.disabled = true;
      try {
        const result = await api('POST', '/api/keys', { name: name.value });
        secretBox.hidden = false;
        secretBox.replaceChildren(
          h('div', { class: 'set-head' }, h('h2', { text: 'Sua chave API foi criada' }), h('p', { class: 'muted', text: 'Copie e guarde agora. Por segurança, a chave completa não será mostrada novamente.' })),
          h('code', { class: 'api-key-value', text: result.key }),
          h('div', { class: 'api-key-actions' }, h('button', { class: 'btn btn-primary', type: 'button', onclick: () => copy(result.key) }, icon('copy'), ' Copiar chave'))
        );
        name.value = '';
        await refreshList();
      } catch (error) { toast(error.message || 'Não consegui criar a API Key.', { error: true }); }
      finally { createButton.disabled = false; }
    });

    const catalog = h('section', { class: 'panel integration-catalog' },
      h('div', { class: 'set-head' }, h('h2', { text: 'Integrações' }), h('p', { class: 'muted', text: 'Explore opções de conexão. A disponibilidade depende da integração de cada serviço.' })));
    const services = [
      ['Bancos e Open Finance', 'Conexão bancária via provedor autorizado', 'Planejado'],
      ['Kiwify', 'Checkout de assinaturas', 'Checkout disponível'],
      ['Google', 'Serviços Google e Gemini', 'Planejado'],
      ['Mercado Pago', 'Pagamentos e vendas', 'Planejado'],
      ['Webhooks e API', 'Integre sistemas externos com lançamentos', 'API disponível']
    ];
    for (const [name, desc, state] of services) catalog.append(h('div', { class: 'integration-row' }, h('div', { class: 'grow' }, h('b', { text: name }), h('p', { class: 'muted', text: desc })), h('span', { class: 'tag', text: state })));
    root.append(header, catalog, notice, form, secretBox, listBox, docs);
    try { await refreshList(); } catch (error) { listBox.textContent = error.message || 'Não consegui carregar suas chaves.'; }
    return root;
  };
})();
