/* Modelos de negócio (kits): linguagem, campos, etapas do funil e pedidos de texto para cada segmento.
   Arquivo compartilhado: o navegador e o servidor leem a mesma definição. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.NB = Object.assign(root.NB || {}, factory()); })(typeof self !== 'undefined' ? self : this, function () {
  const STAGES = ['novo', 'contato', 'etapa', 'proposta', 'ganho', 'perdido'];
  const ACCENTS = ['orange', 'ink', 'green', 'blue', 'purple', 'red', 'teal', 'gold'];

  const KITS = {
    imoveis: {
      id: 'imoveis', name: 'Corretor de imóveis', icon: 'home', tagline: 'Imóveis, visitas e propostas',
      plural: 'Imóveis', one: 'imóvel', add: 'Novo imóvel', cta: 'Quero visitar este imóvel',
      kinds: ['Venda', 'Aluguel', 'Lançamento'], cats: ['Apartamento', 'Casa', 'Terreno', 'Sala comercial', 'Cobertura', 'Chácara'],
      fields: ['Quartos', 'Área (m²)', 'Bairro'], sources: ['Instagram', 'WhatsApp', 'Portal de imóveis', 'Indicação', 'Placa', 'Vitrine Nairbo'],
      stages: { novo: 'Novo contato', contato: 'Em contato', etapa: 'Visita agendada', proposta: 'Proposta enviada', ganho: 'Negócio fechado', perdido: 'Perdido' },
      quote: 'Proposta de compra', price: 'Valor do imóvel',
      examples: [
        { name: 'Apartamento 2 quartos no Centro', cat: 'Apartamento', kind: 'Venda', cents: 32000000, f1: '2', f2: '68', f3: 'Centro', desc: 'Apartamento arejado, com varanda, 1 vaga de garagem e portaria 24h. A poucos passos do comércio e do transporte.' },
        { name: 'Casa com quintal e churrasqueira', cat: 'Casa', kind: 'Venda', cents: 54000000, f1: '3', f2: '160', f3: 'Jardim das Flores', desc: 'Casa térrea com suíte, quintal amplo, churrasqueira e espaço para 2 carros. Rua tranquila e segura.' },
        { name: 'Studio mobiliado para alugar', cat: 'Apartamento', kind: 'Aluguel', cents: 220000, f1: '1', f2: '32', f3: 'Aldeota', desc: 'Studio mobiliado, internet inclusa no condomínio, perto de universidades e restaurantes.' },
      ],
    },
    restaurante: {
      id: 'restaurante', name: 'Restaurante e delivery', icon: 'cart', tagline: 'Cardápio digital, pedidos e promoções',
      plural: 'Cardápio', one: 'prato', add: 'Novo prato', cta: 'Pedir pelo WhatsApp',
      kinds: ['Prato', 'Bebida', 'Sobremesa', 'Combo'], cats: ['Entradas', 'Pratos principais', 'Pizzas', 'Lanches', 'Bebidas', 'Sobremesas'],
      fields: ['Serve', 'Preparo', 'Observação'], sources: ['Instagram', 'WhatsApp', 'iFood', 'QR da mesa', 'Indicação', 'Vitrine Nairbo'],
      stages: { novo: 'Novo pedido', contato: 'Em atendimento', etapa: 'Em preparo', proposta: 'Saiu para entrega', ganho: 'Concluído', perdido: 'Cancelado' },
      quote: 'Orçamento de evento', price: 'Preço',
      examples: [
        { name: 'Parmegiana de frango', cat: 'Pratos principais', kind: 'Prato', cents: 3890, f1: '1 pessoa', f2: '25 min', f3: 'Acompanha arroz e batata frita', desc: 'Filé de frango empanado, molho de tomate caseiro e queijo gratinado.' },
        { name: 'Hambúrguer artesanal', cat: 'Lanches', kind: 'Prato', cents: 3200, f1: '1 pessoa', f2: '20 min', f3: 'Pão brioche', desc: 'Blend de 180 g, queijo cheddar, cebola caramelizada e molho da casa.' },
        { name: 'Combo família', cat: 'Pratos principais', kind: 'Combo', cents: 11900, old: 13900, f1: '4 pessoas', f2: '35 min', f3: 'Refrigerante 2 L incluso', desc: 'Dois pratos principais, porção de fritas e refrigerante de 2 litros.' },
      ],
    },
    industria: {
      id: 'industria', name: 'Indústria e fabricação', icon: 'package', tagline: 'Produtos, cotações e pedidos B2B',
      plural: 'Produtos', one: 'produto', add: 'Novo produto', cta: 'Pedir cotação',
      kinds: ['Linha padrão', 'Sob encomenda', 'Lançamento'], cats: ['Linha padrão', 'Sob medida', 'Peças e reposição', 'Embalagens'],
      fields: ['Código (SKU)', 'Pedido mínimo', 'Prazo de entrega'], sources: ['Indicação', 'Site', 'Feira', 'LinkedIn', 'Representante', 'Vitrine Nairbo'],
      stages: { novo: 'Nova cotação', contato: 'Em contato', etapa: 'Amostra ou visita técnica', proposta: 'Proposta enviada', ganho: 'Pedido fechado', perdido: 'Perdido' },
      quote: 'Proposta comercial', price: 'Preço unitário',
      examples: [
        { name: 'Caixa de papelão reforçada 40x30', cat: 'Embalagens', kind: 'Linha padrão', cents: 480, f1: 'CX-4030', f2: '500 un.', f3: '7 dias úteis', desc: 'Caixa de papelão ondulado de parede dupla, ideal para e-commerce e transporte de itens pesados.' },
        { name: 'Peça usinada sob medida', cat: 'Sob medida', kind: 'Sob encomenda', cents: 9500, f1: 'USI-001', f2: '50 un.', f3: '15 dias úteis', desc: 'Usinagem de precisão conforme o seu desenho técnico. Aço, alumínio ou latão.' },
      ],
    },
    empresas: {
      id: 'empresas', name: 'Empresa de serviços', icon: 'briefcase', tagline: 'Serviços, propostas e carteira de clientes',
      plural: 'Serviços', one: 'serviço', add: 'Novo serviço', cta: 'Pedir orçamento',
      kinds: ['Serviço', 'Pacote', 'Mensalidade'], cats: ['Consultoria', 'Manutenção', 'Marketing', 'Treinamento', 'Outros'],
      fields: ['Duração', 'Entrega', 'Atendimento'], sources: ['Indicação', 'Instagram', 'Google', 'LinkedIn', 'WhatsApp', 'Vitrine Nairbo'],
      stages: { novo: 'Novo lead', contato: 'Em contato', etapa: 'Reunião ou diagnóstico', proposta: 'Proposta enviada', ganho: 'Contrato fechado', perdido: 'Perdido' },
      quote: 'Proposta comercial', price: 'Valor',
      examples: [
        { name: 'Consultoria inicial', cat: 'Consultoria', kind: 'Serviço', cents: 45000, f1: '2 horas', f2: 'Relatório em PDF', f3: 'Online ou presencial', desc: 'Diagnóstico do seu cenário atual e plano de ação com prioridades claras.' },
        { name: 'Pacote mensal de acompanhamento', cat: 'Consultoria', kind: 'Mensalidade', cents: 180000, f1: '1 mês', f2: 'Reuniões semanais', f3: 'Suporte por WhatsApp', desc: 'Acompanhamento contínuo com reuniões semanais e suporte no dia a dia.' },
      ],
    },
    software: {
      id: 'software', name: 'Empresa de software', icon: 'plug', tagline: 'Planos, demos e assinaturas',
      plural: 'Planos e produtos', one: 'plano', add: 'Novo plano', cta: 'Agendar demonstração',
      kinds: ['Assinatura', 'Licença', 'Projeto sob medida', 'Serviço'], cats: ['Planos', 'Add-ons', 'Implantação', 'Suporte'],
      fields: ['Cobrança', 'Usuários incluídos', 'Destaque'], sources: ['Site', 'Teste grátis', 'Indicação', 'LinkedIn', 'Google', 'Vitrine Nairbo'],
      stages: { novo: 'Novo lead', contato: 'Em contato', etapa: 'Demo ou teste grátis', proposta: 'Proposta enviada', ganho: 'Cliente ativo', perdido: 'Perdido' },
      quote: 'Proposta comercial', price: 'Preço',
      examples: [
        { name: 'Plano Essencial', cat: 'Planos', kind: 'Assinatura', cents: 9900, f1: 'Mensal', f2: '3 usuários', f3: 'Para começar', desc: 'Tudo o que um time pequeno precisa para começar, com suporte por e-mail.' },
        { name: 'Plano Profissional', cat: 'Planos', kind: 'Assinatura', cents: 29900, f1: 'Mensal', f2: '15 usuários', f3: 'Mais escolhido', desc: 'Automações, relatórios avançados, integrações e suporte prioritário.' },
        { name: 'Implantação guiada', cat: 'Implantação', kind: 'Serviço', cents: 250000, f1: 'Pagamento único', f2: 'Time ilimitado', f3: 'Em até 10 dias', desc: 'Configuração completa, migração de dados e treinamento da sua equipe.' },
      ],
    },
  };

  // Pedidos de texto que a IA sabe escrever. O texto do pedido (prompt) é do servidor: o navegador só escolhe o id.
  const WRITERS = [
    { id: 'post', label: 'Post para Instagram', hint: 'Legenda com gancho, corpo e chamada para ação', icon: 'camera', prompt: 'Escreva uma legenda de Instagram: primeira linha que prenda a atenção, corpo curto e fácil de ler, chamada para ação clara e de 5 a 8 hashtags relevantes no final.' },
    { id: 'reels', label: 'Roteiro de Reels', hint: 'Vídeo de 20 a 30 segundos, cena a cena', icon: 'play', prompt: 'Escreva um roteiro de vídeo curto (Reels/TikTok) de 20 a 30 segundos: gancho nos 3 primeiros segundos, cenas numeradas com o que mostrar e o que falar, e chamada para ação no final.' },
    { id: 'anuncio', label: 'Anúncio pago', hint: 'Texto para Meta Ads ou Google Ads', icon: 'target', prompt: 'Escreva 3 variações de anúncio pago: título (até 40 caracteres), texto principal (até 125 caracteres) e chamada para ação. Cada variação com um ângulo diferente: benefício, urgência e prova social honesta (sem inventar números).' },
    { id: 'whatsapp', label: 'Mensagem de WhatsApp', hint: 'Divulgação ou retorno para clientes', icon: 'message-circle', prompt: 'Escreva uma mensagem de WhatsApp curta, calorosa e direta, no tom de uma conversa, sem parecer spam, com uma pergunta ou chamada para ação no final. Use no máximo 2 emojis.' },
    { id: 'descricao', label: 'Descrição de venda', hint: 'Texto persuasivo para o item do catálogo', icon: 'note', prompt: 'Escreva uma descrição de venda persuasiva, em 2 parágrafos curtos e uma lista de 3 a 5 destaques, usando apenas as informações fornecidas.' },
    { id: 'followup', label: 'Follow-up de cliente', hint: 'Retomar a conversa sem pressionar', icon: 'timer', prompt: 'Escreva 3 mensagens de follow-up em sequência (dia 1, dia 3 e dia 7) para retomar a conversa com um cliente que ainda não decidiu. Tom educado, sem pressão, cada uma com um motivo novo para responder.' },
    { id: 'avaliacao', label: 'Resposta a avaliação', hint: 'Responder elogio ou crítica com classe', icon: 'crown', prompt: 'Escreva uma resposta pública para a avaliação de um cliente. Agradeça, reconheça o que foi dito, seja específico, e se for crítica ofereça uma solução e um canal para continuar a conversa. Nunca discuta com o cliente.' },
    { id: 'email', label: 'E-mail comercial', hint: 'Assunto e corpo para prospecção', icon: 'mail', prompt: 'Escreva um e-mail comercial curto: 3 opções de assunto, saudação, corpo em até 120 palavras com um benefício concreto e uma chamada para ação única.' },
    { id: 'promo', label: 'Promoção relâmpago', hint: 'Oferta com prazo para postar hoje', icon: 'spark', prompt: 'Crie uma promoção relâmpago: nome da oferta, texto para story (curto), texto para WhatsApp e regra simples da promoção, com prazo claro. Não invente descontos além dos informados.' },
    { id: 'bio', label: 'Bio e apresentação', hint: 'Bio do Instagram e texto "sobre nós"', icon: 'user', prompt: 'Escreva 3 opções de bio de Instagram (até 150 caracteres) e um texto "sobre nós" de 2 parágrafos curtos, a partir das informações fornecidas.' },
    { id: 'bio', label: 'Bio e apresentação', hint: 'Bio do Instagram e texto "sobre nós"', icon: 'user', prompt: 'Escreva 3 opções de bio de Instagram (até 150 caracteres) e um texto "sobre nós" de 2 parágrafos curtos, a partir das informações fornecidas.' },
    { id: 'campanha', label: 'Campanha multiplataforma', hint: 'Um pacote de conteúdo adaptado para cada rede', icon: 'target', prompt: 'Crie um pacote de campanha multiplataforma usando somente os canais selecionados no pedido. Para cada canal, escreva materiais realmente adequados ao formato: Instagram: legenda com gancho, CTA, hashtags e 3 ideias de Stories; TikTok: roteiro vertical de 20 a 30 segundos com cenas, falas e texto na tela; Facebook: texto de publicação e título; Google Ads: 3 títulos curtos e 2 descrições; LinkedIn: publicação profissional; WhatsApp: mensagem curta e pessoal, sem spam. Inclua uma ideia visual central e um calendário simples de 3 publicações. Separe claramente por canal. Não crie campanhas para canais não selecionados e nunca invente preços, resultados, depoimentos ou descontos.' },
  ];
  const TONES = ['Profissional', 'Amigável', 'Descontraído', 'Premium', 'Direto ao ponto'];

  const waDigits = (phone) => { const d = String(phone || '').replace(/\D+/g, ''); if (!d) return ''; return d.length <= 11 ? '55' + d : d; };
  const waLink = (phone, text) => { const d = waDigits(phone); return d ? `https://wa.me/${d}${text ? '?text=' + encodeURIComponent(text) : ''}` : ''; };
  const RESERVED_SLUGS = ['app', 'api', 'admin', 'entrar', 'docs', 'v', 'login', 'nairbo', 'static', 'assets', 'css', 'js', 'img', 'fonts', 'health'];
  const slugify = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  const validSlug = (s) => /^[a-z0-9](?:[a-z0-9-]{1,38})[a-z0-9]$/.test(s) && !s.includes('--') && !RESERVED_SLUGS.includes(s);
  return { KITS, STAGES, ACCENTS, WRITERS, TONES, waDigits, waLink, slugify, validSlug };
});
