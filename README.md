# Calc Beer

Calculadora que compara cervejas pelo **preço do litro**: lata, latão, long neck, garrafa, litrão e fardos.
Site: https://calcbeer.com.br · Instagram: [@calcbeer](https://www.instagram.com/calcbeer)

Um projeto [Cotidiana Soluções](https://github.com/rodrigohaynan).

## Funcionalidades

- Resultado ao vivo, sem precisar apertar "Comparar"
- Tamanhos comuns com um toque (269, 350, 355, 473, 600 ml e 1 L) ou qualquer outro
- Campo de **unidades no preço** para comparar fardos (ex.: 12 latas por R$ 39,90)
- Ranking com diferença percentual e quanto custaria o mesmo volume na opção mais barata
- Aceita preço no formato brasileiro (`3,49`, `R$ 1.234,56`)
- Compartilhar resultado (WhatsApp e outros apps)
- Guarda a última comparação no aparelho e tem "Desfazer" ao limpar
- Funciona **sem internet** depois do primeiro acesso (PWA, pode ser instalado na tela inicial)
- Acessível: rótulos, foco visível, navegação por teclado, respeita "reduzir movimento"
- Sem cookies, sem rastreadores, fontes hospedadas no próprio site

## App para Android

A pasta `android/` tem um app que abre o site (sempre atualizado) e usa uma cópia embutida quando não há internet.
O workflow `.github/workflows/android.yml` compila o APK e publica em **Releases** a cada mudança na `main`.

- Link fixo de download: https://github.com/rodrigohaynan/calcbeer.com.br/releases/latest/download/calcbeer.apk
- O site mostra um aviso de download para quem acessa pelo Android (some dentro do app e por 30 dias depois de fechado).
- Para publicar, o repositório precisa dos segredos `ANDROID_KEYSTORE_BASE64` e `ANDROID_KEYSTORE_PASSWORD`
  (Settings → Secrets and variables → Actions). Guarde o keystore: sem ele não dá para lançar atualizações do app.

## Estrutura

```
index.html            calculadora
privacidade.html      política de privacidade
css/style.css         estilos (espuma + cerveja, etiqueta de gôndola)
js/calc.js            regras de cálculo (funções puras, testadas)
js/app.js             interface
sw.js                 service worker (offline)
manifest.webmanifest  instalação como app
assets/               logo, ícones, imagem de compartilhamento
fonts/                Archivo Black e DM Sans (licença OFL)
tests/                testes do cálculo
android/              app Android (WebView)
.github/workflows/    geração automática do APK
```

## Rodar localmente

```bash
npm start   # http://localhost:8080
npm test    # testes do cálculo (Node 18+)
```

Não há etapa de build: é HTML, CSS e JavaScript puros. Qualquer hospedagem estática serve (Netlify, GitHub Pages, Vercel).

Ao alterar arquivos do site, aumente a versão em `sw.js` (`CACHE`) para os visitantes receberem a atualização.
