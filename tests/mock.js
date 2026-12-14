// dados simulados com o formato real do banco (títulos/áreas reais vistos no Supabase)
const hojeSP = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo'}).format(new Date());
const add=(iso,n)=>{const d=new Date(iso+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const A={trab:'a-trab',pes:'a-pes',sau:'a-sau',men:'a-men',fin:'a-fin'};
const areas=[{id:A.pes,nome:'Pessoal',cor:'#7aa2f7',icone:'🏠',ordem:1},{id:A.trab,nome:'Trabalho',cor:'#2FB5A0',icone:'💼',ordem:2},{id:A.sau,nome:'Saúde',cor:'#e0af68',icone:'❤️',ordem:3},{id:A.men,nome:'Mente',cor:'#bb9af7',icone:'🧠',ordem:4},{id:A.fin,nome:'Finanças',cor:'#9ece6a',icone:'💰',ordem:5}];
const P=(id,nome,area,tipo,pai)=>({id,nome,area_id:area,tipo,pai_id:pai||null,status:'ativo',icone:'📁'});
const projetos=[P('f-urb','Urbitá',A.trab,'frente'),P('f-tip','Tipolis',A.trab,'frente'),P('f-nobi','Nobi',A.trab,'frente'),P('f-casa','Casa',A.pes,'frente'),P('f-esc','Escrita',A.men,'frente'),
 P('p-pitch','Pitch do fundo imobiliário',A.trab,'projeto','f-tip'),P('p-conv','Convênio com a prefeitura',A.trab,'projeto','f-urb')];
let n=0;const T=(o)=>({id:'t'+(++n),titulo:'',descricao:null,area_id:A.trab,projeto_id:null,vencimento:null,hora:null,prioridade:4,estimativa_min:null,etiquetas:[],links:[],subtarefas:[],comentarios:[],ordem:0,origem:'manual',concluida:false,abandonada:false,criado_em:new Date(Date.now()-n*3600e3).toISOString(),tipo_acao:null,urgencia:'nenhuma',responder_a:null,...o});
const tarefas=[
 T({titulo:'Responder Marina sobre o cronograma do convênio e confirmar a reunião de quinta com a equipe jurídica da prefeitura',projeto_id:'p-conv',prioridade:1,vencimento:add(hojeSP,-2),tipo_acao:'responder',urgencia:'imediata',responder_a:'Marina Costa',estimativa_min:15,etiquetas:['triagem']}),
 T({titulo:'Enviar minuta do contrato de cessão ao jurídico',projeto_id:'f-tip',prioridade:2,vencimento:hojeSP,tipo_acao:'enviar',urgencia:'alta',responder_a:'Dr. Paulo',estimativa_min:20}),
 T({titulo:'Revisar projeção de caixa do pitch',projeto_id:'p-pitch',prioridade:2,vencimento:hojeSP,hora:'10:00:00',tipo_acao:'revisar',urgencia:'alta',estimativa_min:90,ordem:1,links:[{url:'https://docs.google.com/spreadsheets/d/abc',titulo:'Projeção de caixa'}]}),
 T({titulo:'Montar slides do pitch',projeto_id:'p-pitch',prioridade:2,vencimento:add(hojeSP,2),tipo_acao:'escrever',urgencia:'media',estimativa_min:180,ordem:2,subtarefas:[{texto:'Estrutura',feito:true},{texto:'Dados de mercado',feito:false}]}),
 T({titulo:'Pesquisar benchmarks de PPP em habitação',projeto_id:'p-pitch',prioridade:3,vencimento:add(hojeSP,3),tipo_acao:'pesquisar',urgencia:'media',estimativa_min:60,ordem:0,concluida:true,concluida_em:new Date().toISOString()}),
 T({titulo:'Acompanhar aprovação do alvará da obra',projeto_id:'f-urb',prioridade:3,vencimento:hojeSP,tipo_acao:'acompanhar',urgencia:'baixa',responder_a:'Roberto',estimativa_min:10}),
 T({titulo:'Reunião de alinhamento com a equipe Nobi',projeto_id:'f-nobi',prioridade:3,vencimento:hojeSP,hora:'14:00:00',estimativa_min:60,tipo_acao:'reuniao'}),
 T({titulo:'Entregar weekly report da Tipolis',projeto_id:'f-tip',prioridade:2,vencimento:hojeSP,hora:'10:00:00',tipo_acao:'enviar',urgencia:'alta'}),
 T({titulo:'Pagar IPTU do apartamento',area_id:A.fin,projeto_id:null,prioridade:2,vencimento:add(hojeSP,1),tipo_acao:'pagar',urgencia:'alta',estimativa_min:5}),
 T({titulo:'Franquias de incorporadoras: modelo escalável para expansão regional',projeto_id:'f-urb',tipo_acao:'ler',etiquetas:['triagem'],links:[{url:'https://www.portalvgv.com.br/franquias-de-incorporadoras-modelo-escalavel/',titulo:'https://www.portalvgv.com.br/franquias-de-incorporadoras-modelo-escalavel/'}]}),
 T({titulo:'Search Fund (Entrepreneurship Through Acquisition)',area_id:A.men,etiquetas:['triagem','Ideia']}),
 T({titulo:'Jaynit (@jaynitx) no X',area_id:A.men,tipo_acao:'ler',etiquetas:['triagem'],links:[{url:'https://x.com/jaynitx/status/2001588098573176914',titulo:'https://x.com/jaynitx/status/2001588098573176914'}]}),
 T({titulo:'Como stakeholders podem se organizar em cima de cidades inteligentes',projeto_id:'f-urb',etiquetas:['triagem','Ideia']}),
 T({titulo:'Structural Continuity in Public-Private Partnerships',projeto_id:'f-tip',tipo_acao:'ler',etiquetas:['triagem'],links:[{url:'https://x0nx0.substack.com/p/structural-continuity-in-public-private',titulo:'https://x0nx0.substack.com/p/structural-continuity'}]}),
 T({titulo:'Investimento em infraestrutura (rodovias, portos, aeroportos) via FIP',projeto_id:'f-tip',etiquetas:['triagem','Ideia','reavaliar:'+add(hojeSP,20)]}),
 T({titulo:'Capítulo 3 do romance',area_id:A.men,projeto_id:'f-esc',prioridade:3,vencimento:add(hojeSP,5),tipo_acao:'escrever',estimativa_min:120}),
 T({titulo:'Trocar lâmpadas da sala',area_id:A.pes,projeto_id:'f-casa',prioridade:4,vencimento:add(hojeSP,7),estimativa_min:15}),
];
const evAt=(dia,h1,m1,h2,m2,o)=>{const iso=(d,h,m)=>d+'T'+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':00-03:00';return {id:'e'+(++n),fonte:'google',conta:'raafaleandro@gmail.com',calendario:'Tipolis',evento_ref:'x'+n,titulo:'',inicio:iso(dia,h1,m1),fim:iso(dia,h2,m2),dia_inteiro:false,local:null,link:null,status:'confirmado',area_id:A.trab,projeto_id:'f-tip',atualizado_em:new Date().toISOString(),...o}};
const eventos=[
 evAt(hojeSP,9,0,10,0,{titulo:'Daily Tipolis',calendario:'Tipolis'}),
 evAt(hojeSP,9,30,11,0,{titulo:'Comitê de investimentos',calendario:'Calendário',fonte:'outlook',conta:'leandro@tipolis.com'}),
 evAt(hojeSP,11,0,12,0,{titulo:'1:1 Urbitá',calendario:'Urbitá',projeto_id:'f-urb'}),
 evAt(hojeSP,15,0,17,30,{titulo:'Workshop de produto',calendario:'Agenda Geral UP',projeto_id:'f-urb',status:'provisorio'}),
 evAt(hojeSP,19,0,20,0,{titulo:'Jantar com a família',calendario:'Pessoal',area_id:A.pes,projeto_id:null}),
 evAt(add(hojeSP,1),10,0,12,0,{titulo:'Visita técnica à obra',calendario:'Urbitá',projeto_id:'f-urb'}),
 evAt(add(hojeSP,1),13,0,14,0,{titulo:'Cancelado: almoço',status:'cancelado'}),
 {id:'e-all',fonte:'google',conta:'raafaleandro@gmail.com',calendario:'Pessoal',evento_ref:'all',titulo:'Aniversário do Pedro',inicio:hojeSP+'T00:00:00-03:00',fim:add(hojeSP,1)+'T00:00:00-03:00',dia_inteiro:true,local:null,link:null,status:'confirmado',area_id:A.pes,projeto_id:null,atualizado_em:new Date().toISOString()},
];
const entrada=[
 {id:'n1',texto:'@Rafael consegue revisar o termo de referência até sexta? Preciso levar na reunião de segunda.',origem:'slack',canal:'#urbita-projetos',remetente:'Marina Costa',recebido_em:new Date(Date.now()-3600e3).toISOString(),conta_origem:'profissional',status_triagem:'proposto',resultado:{area:'Trabalho',frente:'Urbitá',tipo_acao:'revisar',prioridade:2,prazo:add(hojeSP,3),duracao_min:45,urgencia:'alta'},criado_em:new Date().toISOString()},
 {id:'n2',texto:'Assunto: Reajuste do contrato de locação — favor confirmar até dia 20.',origem:'email',canal:null,remetente:'imobiliaria@exemplo.com.br',recebido_em:new Date(Date.now()-7200e3).toISOString(),conta_origem:'pessoal',status_triagem:'revisar',motivo:'área ambígua',resultado:null,criado_em:new Date().toISOString()},
 {id:'n3',texto:'Pendência do operador: revisar anúncio do Studio 302',origem:'backlog',canal:null,remetente:'Nobi',recebido_em:new Date(Date.now()-86400e3).toISOString(),conta_origem:'profissional',status_triagem:'proposto',resultado:{area:'Trabalho',frente:'Nobi',tipo_acao:'revisar',prioridade:3,prazo:null,duracao_min:30},criado_em:new Date().toISOString()},
];
const revisoes=[{id:'r1',tipo:'noturna',periodo_inicio:add(hojeSP,-1),periodo_fim:add(hojeSP,-1),metricas:{feitas:5,adiadas:2,canceladas:1,horas_teoricas:6.5,plano_ids:['t4','t3']},respostas:{diagnostico:'Dia produtivo, mas reuniões comeram a tarde.\nA revisão do pitch ficou para amanhã.',revisao:'Concluí o essencial de Urbitá.'},criado_em:new Date(Date.now()-14*3600e3).toISOString()}];
const configuracoes=[{chave:'janela_util',valor:8},{chave:'agenda_janela',valor:{inicio:'07:00',fim:'22:00'}},{chave:'triagem_modo',valor:'ensaio'},{chave:'nome',valor:'Rafa'}];
window.__MOCK={areas,projetos,tarefas,eventos,entrada,revisoes,configuracoes};
