const LS = {
    ler(k, padrao) { try { return JSON.parse(localStorage.getItem(k)) ?? padrao; } catch { return padrao; } },
    gravar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }
};

const CATEGORIAS = ["Acessórios", "Chaves", "Documentos", "Eletrônicos", "Roupas", "Outros"];

// Imagem fictícia (SVG embutido) para anúncios de exemplo
const VISUAL = {
    "Acessórios": ["#fde7c8", "#e8a317", "👜"], "Chaves": ["#d9e8f7", "#1769aa", "🔑"],
    "Documentos": ["#e4e9f0", "#4a5f75", "🪪"], "Eletrônicos": ["#d9f3ea", "#0b7a5e", "🎧"],
    "Roupas": ["#e6dcf5", "#6b46a8", "🧥"], "Outros": ["#eee", "#777", "📦"]
};
function imagemFicticia(categoria, nome) {
    const [fundo, cor, emoji] = VISUAL[categoria] || VISUAL["Outros"];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="${fundo}"/><circle cx="330" cy="50" r="90" fill="${cor}" opacity=".12"/><circle cx="60" cy="270" r="110" fill="${cor}" opacity=".1"/><text x="200" y="175" font-size="110" text-anchor="middle">${emoji}</text><text x="200" y="255" font-size="22" font-family="sans-serif" font-weight="700" fill="${cor}" text-anchor="middle">${nome}</text></svg>`;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

const EXEMPLOS = [
    { id: "e1", nome: "Carteira preta", categoria: "Acessórios", local: "Faculdade", tipo: "achado", descricao: "Encontrada perto da biblioteca. Tem alguns cartões dentro.", contato: "contato@exemplo.com", donoNome: "Exemplo", dono: null, data: "2026-11-20", foto: null, resolvido: false },
    { id: "e2", nome: "Chaveiro", categoria: "Chaves", local: "Centro", tipo: "perdido", descricao: "Chaveiro com três chaves e um pingente azul.", contato: "contato@exemplo.com", donoNome: "Exemplo", dono: null, data: "2026-11-22", foto: null, resolvido: false },
    { id: "e3", nome: "Fone de ouvido branco", categoria: "Eletrônicos", local: "Ponto de ônibus", tipo: "perdido", descricao: "Fone sem fio, estojo branco.", contato: "contato@exemplo.com", donoNome: "Exemplo", dono: null, data: "2026-11-24", foto: null, resolvido: false },
    { id: "e4", nome: "Casaco azul", categoria: "Roupas", local: "Cantina", tipo: "achado", descricao: "Casaco azul-marinho, tamanho M.", contato: "contato@exemplo.com", donoNome: "Exemplo", dono: null, data: "2026-11-25", foto: null, resolvido: false }
];

const LIMITE_DENUNCIAS = 3;

function palavras(t) {
    return new Set(t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .split(/[^a-z0-9]+/).filter(p => p.length > 2 && !["com","para","uma","dos","das","que","sem","tem"].includes(p)));
}
function comuns(a, b) { const B = palavras(b); return [...palavras(a)].filter(p => B.has(p)).length; }
function pontuar(a, b) {
    let p = 0;
    if (a.categoria === b.categoria) p += 3;
    p += Math.min(comuns(a.nome, b.nome), 2) * 3;
    p += Math.min(comuns(a.local, b.local), 2) * 2;
    p += Math.min(comuns(a.descricao || "", (b.descricao || "") + " " + b.nome), 3);
    return p;
}

const Dados = {
    objetos() {
        let l = LS.ler("ap_objetos", null);
        if (!l) l = EXEMPLOS;
        // dá imagem fictícia aos exemplos que ainda não têm foto
        let mudou = false;
        l.forEach(o => { if (!o.foto && !o.dono && /^e\d+$/.test(o.id)) { o.foto = imagemFicticia(o.categoria, o.nome); mudou = true; } });
        if (mudou || !LS.ler("ap_objetos", null)) LS.gravar("ap_objetos", l);
        return l;
    },
    denuncias() { return LS.ler("ap_denuncias", []); },
    salvarDenuncias(l) { return LS.gravar("ap_denuncias", l); },
    // anúncios com 3 denúncias de pessoas diferentes saem da lista até revisão
    ocultos() {
        const c = {};
        this.denuncias().forEach(d => { c[d.objetoId] = (c[d.objetoId] || 0) + 1; });
        return Object.keys(c).filter(id => c[id] >= LIMITE_DENUNCIAS);
    },
    // sugestões: anúncios do tipo oposto com categoria, local e palavras parecidas
    correspondencias(o) {
        const oculto = this.ocultos();
        return this.objetos()
            .filter(x => x.id !== o.id && x.tipo !== o.tipo && !x.resolvido && !oculto.includes(x.id))
            .map(x => ({ obj: x, pontos: pontuar(o, x) }))
            .filter(r => r.pontos >= 4)
            .sort((a, b) => b.pontos - a.pontos).slice(0, 3);
    },
    salvarObjetos(l) { return LS.gravar("ap_objetos", l); },
    usuarios() { return LS.ler("ap_usuarios", []); },
    salvarUsuarios(l) { return LS.gravar("ap_usuarios", l); },
    sessao() { return LS.ler("ap_sessao", null); },
    entrar(u) { LS.gravar("ap_sessao", { nome: u.nome, email: u.email, tel: u.tel || "" }); },
    sair() { localStorage.removeItem("ap_sessao"); },
    recuperacao() { return LS.ler("ap_recuperacao", {}); },
    salvarRecuperacao(r) { return LS.gravar("ap_recuperacao", r); }
};


function h(tag, attrs = {}, ...filhos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
        if (k === "class") e.className = v;
        else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
        else e.setAttribute(k, v);
    }
    e.append(...filhos);
    return e;
}

async function hash(texto) {
    if (globalThis.crypto && crypto.subtle) {
        const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
        return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
    }
    return btoa(texto);
}

function reduzirImagem(arquivo, max = 800) {
    return new Promise((ok, erro) => {
        const img = new Image();
        const url = URL.createObjectURL(arquivo);
        img.onload = () => {
            const e = Math.min(1, max / Math.max(img.width, img.height));
            const c = document.createElement("canvas");
            c.width = Math.round(img.width * e);
            c.height = Math.round(img.height * e);
            c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
            URL.revokeObjectURL(url);
            ok(c.toDataURL("image/jpeg", 0.7));
        };
        img.onerror = () => erro(new Error("Imagem inválida"));
        img.src = url;
    });
}

function paginaAtual() {
    return location.pathname.split("/").pop() + location.search;
}

function irParaLogin() {
    location.href = "login.html?volta=" + encodeURIComponent(paginaAtual() || "index.html");
}

function montarMenu() {
    const nav = document.getElementById("menu");
    const s = Dados.sessao();
    nav.replaceChildren(
        h("a", { href: "index.html" }, "Início"),
        h("a", { href: "index.html#objetos" }, "Pesquisar"),
        h("a", { href: "como-funciona.html" }, "Como funciona")
    );
    if (s) {
        nav.append(
            h("span", { class: "ola" }, "Olá, " + s.nome.split(" ")[0]),
            h("a", { href: "#", onclick: e => { e.preventDefault(); Dados.sair(); location.href = "index.html"; } }, "Sair")
        );
    } else {
        nav.append(h("a", { href: "#", onclick: e => { e.preventDefault(); irParaLogin(); } }, "Entrar"));
    }
    montarRodape();
}

function montarRodape() {
    const f = document.querySelector("footer");
    if (!f) return;
    f.replaceChildren(
        h("div", { class: "rodape" },
            h("div", {},
                h("strong", {}, "🔎 Achados & Perdidos"),
                h("p", {}, "Conectamos quem perdeu um objeto com quem encontrou.")),
            h("div", {},
                h("strong", {}, "Criadores"),
                h("p", {}, "Allex Junio"),
                h("p", {}, "Guilherme Silva")),
            h("div", {},
                h("strong", {}, "Navegue"),
                h("p", {}, h("a", { href: "index.html" }, "Início")),
                h("p", {}, h("a", { href: "como-funciona.html" }, "Como funciona")))),
        h("p", { class: "direitos" }, "Achados & Perdidos © 2026. Desenvolvido por Allex Junio e Guilherme Silva."));
}


function janelaObjeto(o, aoSalvar) {
    const campo = (rotulo, el) => h("label", {}, rotulo, el);
    const nome = h("input", { name: "nome", required: "", maxlength: "40", value: o.nome });
    const cat = h("select", { name: "categoria" }, ...CATEGORIAS.map(c => { const op = h("option", {}, c); op.selected = c === o.categoria; return op; }));
    const local = h("input", { name: "local", required: "", maxlength: "40", value: o.local });
    const desc = h("textarea", { name: "descricao", rows: "3", maxlength: "300" }); desc.value = o.descricao || "";
    const contato = h("input", { name: "contato", required: "", maxlength: "60", value: o.contato });
    const erro = h("p", { class: "erro", role: "alert" });
    const dlg = h("dialog", { "aria-label": "Editar anúncio" });
    const form = h("form", {}, h("h2", {}, "Editar anúncio"),
        campo("O que é?", nome), campo("Categoria", cat), campo("Local", local),
        campo("Descrição", desc), campo("Contato (WhatsApp ou e-mail)", contato), erro,
        h("div", { class: "form-acoes" },
            h("button", { type: "button", class: "cancelar", onclick: () => dlg.close() }, "Cancelar"),
            h("button", { type: "submit", class: "btn-achei" }, "Salvar alterações")));
    form.addEventListener("submit", e => {
        e.preventDefault();
        Object.assign(o, { nome: nome.value.trim(), categoria: cat.value, local: local.value.trim(), descricao: desc.value.trim(), contato: contato.value.trim() });
        aoSalvar(erro);
    });
    dlg.append(form);
    document.body.append(dlg);
    dlg.showModal();
}