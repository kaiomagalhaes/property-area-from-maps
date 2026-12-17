# Property area from maps

Aplicação React/Vite em português para contornar um imóvel e obter uma **estimativa** em m². O endereço da Casa Sudoeste já vem preenchido.

## Executar

```sh
npm install
npm run dev -- --port 5173
```

Abra http://localhost:5173. Para validar: `npm test` e `npm run build`.

## Sem chave: captura do Google Maps

1. Abra o link do imóvel, selecione satélite e vista de cima, sem inclinação.
2. Capture o imóvel **com a barra de escala visível**. Preserve a imagem inteira, sem esticar ou mudar de perspectiva.
3. Carregue a captura. Clique nas duas pontas da barra de escala e informe sua distância em metros (por exemplo, 10).
4. Selecione “Desenhar contorno”, clique nos cantos da kitnet em sequência e conclua. Arraste os vértices para corrigir.
5. Confirme que delimitou somente a kitnet. Copie a metragem ou exporte `area-kitnet.json` e envie ao agente para continuar o anúncio.

A área usa a fórmula do polígono em pixels multiplicada pelo quadrado da escala metros/pixel. Não use fotos de fachada ou imagens inclinadas neste modo.

## Google Maps interativo

Configure uma chave da **Maps JavaScript API**, com faturamento habilitado e restrições de referência HTTP para a origem em uso (por exemplo, `http://localhost:5173/*`). O mapa inicia na Rua C-61, Setor Sudoeste, Goiânia, nas coordenadas verificadas `-16.6935728, -49.3011393`, com zoom 19. O botão “Voltar ao endereço” restaura essa posição sem apagar o contorno. A posição corresponde à rua: localize a quadra 133, lote 10 antes de medir. A aplicação evita geocodificar o endereço completo, pois o Google pode interpretar C-61 como número 61 de outra rua.

Cole a chave na aplicação (somente memória da sessão), ou copie `.env.example` para `.env.local` e configure `VITE_GOOGLE_MAPS_API_KEY`. Chaves de mapas para navegador ficam visíveis no cliente; restrinja-as por origem e API. Reinicie o Vite após alterar o ambiente.

Clique nos cantos no mapa de satélite, depois em “Concluir contorno”. O polígono é editável; clique com o botão direito em um vértice para removê-lo. Área e perímetro usam a biblioteca `geometry` do Google Maps. A aplicação não depende da antiga Drawing Library.

Referências: [carregamento da API](https://developers.google.com/maps/documentation/javascript/load-maps-js-api), [geometria e áreas](https://developers.google.com/maps/documentation/javascript/geometry).

## Resultado e limites

O JSON inclui endereço, método, área, perímetro, vértices, escala (quando aplicável) e confirmação do usuário. O último resultado exportado também fica no armazenamento local do navegador em `kitnet-area-result`. A captura é processada localmente; não é enviada a um servidor.

Uma imagem aérea mede a projeção delimitada, que pode diferir da área interna devido a paredes, cobertura, pavimentos e espaços compartilhados. A aplicação mantém o resultado identificado como estimativa e não publica nem atualiza a OLX automaticamente.
