# Numeração no padrão nativo do SEEU

O usuário forneceu um PDF exportado pelo SEEU e um PDF gerado pela extensão. A análise foi local, com PyMuPDF e pikepdf. Nenhum arquivo, texto processual, identificador ou credencial foi copiado para o repositório.

## Medidas observadas

No exemplo nativo, as 14 páginas são A4 de **595 × 842 pontos**, sem rotação. A numeração inclui a capa e aparece duas vezes por página.

| Propriedade | Padrão medido |
| --- | --- |
| Texto | `Página N`, sem total de páginas |
| Fonte | Helvetica regular, Type 1, WinAnsi |
| Tamanho | 8 pt |
| Cor | Preto |
| Alinhamento | À direita, margem de 15 pt |
| Baseline superior | `altura − 12` em coordenadas PDF |
| Baseline inferior | `12` em coordenadas PDF |
| X para Página 1 a Página 9 em A4 | 548,42 pt |
| X para Página 10 a Página 14 em A4 | 543,98 pt |
| Canto superior limpo antes da impressão | Retângulo branco de 50 × 14 pt em `(largura − 50, altura − 14)`, preenchimento e traço branco de 1 pt |

As coordenadas PDF têm origem no canto inferior esquerdo. Em leitura com origem no canto superior esquerdo, as baselines do exemplo aparecem em Y = 12 e Y = 830.

O X é calculado pela soma das larguras individuais dos glifos Helvetica, sem kerning, e arredondado a duas casas decimais, reproduzindo os operadores `Tj` do exemplo. A largura agregada com kerning não serve para esse cálculo: deslocaria o número em 0,32 pt. O texto permanece selecionável; não é imagem.

## Conteúdo, orientação e limites da referência

A importação das páginas no exemplo usa matriz identidade (`1 0 0 1 0 0`), sem redução adicional na etapa que acrescenta os números. O código preserva o conteúdo, dimensões, CropBox e rotação da página; apenas acrescenta o retângulo de canto superior e os números, como observado no modelo.

Os PDFs individuais já trazem carimbos próprios do SEEU. A extensão não recria nem altera nomes de signatários, dados processuais ou carimbos de validação.

O exemplo nativo não contém páginas em paisagem. Para páginas com dimensões diferentes ou rotação de 90/180/270 graus, aplicam-se as mesmas margens físicas e fonte no espaço visível da página. Isso mantém os números na posição de leitura correta, sem converter ou achatar o documento. Não se afirma que a referência fornecida demonstre o comportamento nativo para orientações ausentes dela.

## Verificação

- Testes sintéticos conferem posições nativas nas páginas 1, 2 e 14, fonte de 8 pt e preservação de dimensões.
- Testes de rotação cobrem 0, 90, 180 e 270 graus.
- A verificação visual/geométrica independente deve confirmar texto, fonte e baselines no PDF resultante, além da preservação do conteúdo original fora da pequena máscara superior direita.
- Verificação independente executada com PyMuPDF: fonte, tamanho e baselines coincidiram nas 14 páginas do exemplo sintético/nativo com tolerância inferior a 0,001 pt. Cinco casos de rotação/CropBox deslocado passaram. No PDF real de 372 páginas, os dois números de cada página foram encontrados nas posições visíveis esperadas e todas as dimensões e rotações foram preservadas.
