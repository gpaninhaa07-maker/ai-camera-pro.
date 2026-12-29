# AI Camera Pro

Aplicativo de câmera para Android com melhoria de fotos feita no próprio aparelho. Tema escuro (preto, grafite e azul),
pensado para celulares intermediários como o Motorola G24 (4 GB de RAM).

O aplicativo fica na pasta `expo/` e é um aplicativo nativo (Expo / React Native). No Android, a câmera é a `expo-camera`,
que usa o **CameraX** por baixo. O processamento de imagem usa o **Skia** na placa gráfica do celular.

## O que funciona de verdade

| Área | Recurso | Como é feito |
| --- | --- | --- |
| Câmera | Visualização em tempo real, câmera frontal e traseira, captura | `expo-camera` (CameraX) |
| Câmera | Flash automático, ligado e desligado | CameraX |
| Câmera | Zoom pelo controle e com dois dedos | CameraX |
| Câmera | Foco automático contínuo | CameraX |
| Câmera | Temporizador de 3 e 10 segundos | contagem no aplicativo, pode ser cancelada |
| Câmera | Exposição de −2 a +2, em terços | **ajuste digital** aplicado aos pixels da foto (ver limites) |
| Formato | Stories 9:16, Feed 4:5, Quadrado 1:1, Paisagem 16:9 | moldura sobre a prévia; o corte usa a mesma conta da moldura |
| Modos | 7 modos de qualidade | dois passes de shader na GPU (ver abaixo) |
| Ampliação | 2x e 4x, sem deformar | interpolação bicúbica (Catmull-Rom) + nitidez |
| Antes e depois | Controle deslizante, botões Original / Comparar / Resultado, tela cheia | a original nunca é substituída |
| Galeria | Originais e melhoradas, data, tela cheia, excluir com confirmação | arquivos no aparelho + índice local |
| Exportação | Salvar na galeria do Android, compartilhar, tamanho HD ou tamanho do Instagram | `expo-media-library`, `expo-sharing` |
| Importação | Melhorar uma foto que já está no aparelho | `expo-image-picker` |

Nada disso precisa de internet. Nenhuma foto sai do aparelho.

### O que cada modo faz

Antes de aplicar um modo, o aplicativo **mede a foto**: brilho médio, ponto preto e ponto branco, média de cada cor e
ruído. As correções saem dessas medidas (`expo/lib/processing/analysis.ts`), então a mesma foto escura e a mesma foto
clara recebem ajustes diferentes.

| Modo | Processamento |
| --- | --- |
| Qualidade normal | nenhum; só a original é guardada |
| Foto nítida | máscara de nitidez |
| Foto HD | redução leve de ruído, nitidez, contraste local, níveis |
| Foto profissional | balanço de branco, níveis, contraste, vibração de cores, nitidez leve |
| Foto com pouca luz | redução forte de ruído (filtro bilateral), clareamento de sombras conforme a luz medida |
| Super qualidade | todos os ajustes juntos |
| Foto esticada | ampliação 2x ou 4x + redução leve de ruído + nitidez |

## O que NÃO está implementado

Estas funções **não existem** nesta versão e não são simuladas em lugar nenhum da interface. Elas também aparecem na
tela **Recursos** do aplicativo.

- **Rede neural de super-resolução / recuperação generativa de detalhes.** A ampliação é interpolação bicúbica com
  nitidez: não recria detalhes que a câmera não registrou. O ponto de integração é `expo/lib/ai/enhancer.ts`.
- **Exposição no sensor.** A biblioteca de câmera usada não expõe a compensação de exposição do CameraX. O controle
  aplica o ganho na foto depois da captura; a prévia na tela é aproximada.
- **Toque para focar.** O foco é automático e contínuo.
- **Processamento em uma thread separada.** O trabalho pesado roda na GPU e é dividido em etapas com pausas, o que
  mantém o indicador de progresso e o botão Cancelar funcionando; o cancelamento acontece entre uma etapa e outra.
- **Recursos online.** Não há nenhum; por isso não há aviso de conexão.

## Limites de memória

Para não travar um aparelho de 4 GB (`expo/lib/processing/plan.ts`):

- uma foto processada tem no máximo **24 megapixels** e **8192 px** no lado maior;
- quando a ampliação pedida passa disso, o aplicativo usa a maior que cabe, mantém as proporções e mostra o tamanho real;
- cada imagem intermediária é liberada assim que a etapa seguinte não precisa mais dela, também em caso de erro ou
  cancelamento.

## Estrutura

```
expo/
  app/                     telas (interface)
    index.tsx              câmera
    photo/[id].tsx         antes e depois, modos, salvar
    gallery.tsx            galeria interna
    about.tsx              recursos e limites
  components/              peças de interface (moldura, seletores, comparação, folha de exportação)
  lib/
    camera/                formatos do Instagram, corte, flash, temporizador, exposição
    processing/            processamento de imagens: modos, medições, plano de saída, shaders, motor Skia
    ai/                    ponto único de entrada para melhorar fotos (onde entra um modelo neural no futuro)
    gallery/               arquivos no aparelho e índice da galeria
    export/                salvar na galeria do Android, compartilhar, tamanhos
```

Pastas dos arquivos no aparelho: `AICameraPro/Originais`, `AICameraPro/Melhoradas`, `AICameraPro/Miniaturas`.
Álbuns na galeria do Android: `AI Camera Pro Originais` e `AI Camera Pro Melhoradas`.

## Permissões do Android

- `CAMERA` — pedida na primeira abertura, depois de uma explicação.
- `READ_MEDIA_IMAGES` — pedida só ao salvar na galeria do aparelho.
- Microfone: não é usado; a permissão está bloqueada no `app.json`.

## Instalar no Motorola G24

Abra o projeto no Lovable **no próprio celular**, toque em **Install** embaixo da prévia do telefone e depois em
**Install the app**: o Lovable gera o aplicativo e o baixa para o aparelho como um aplicativo independente. Pelo
computador, o mesmo botão **Install** oferece **Try on Android**. Para a Google Play, use
**Publish → Play Store (Android)** (exige conta de desenvolvedor do Google).

## Testes

```
cd expo
bun test lib          # regras de formato, ampliação, modos e correções
tsgo --noEmit         # verificação de tipos
bun run lint
```

## O que foi verificado

- Em um emulador Android: abertura do aplicativo, pedido de permissão da câmera, processamento (Super, Pouca luz e
  Esticada 4x até 4096 × 4096), gravação nas pastas, galeria, antes e depois, e salvar no álbum do aparelho.
- **Não verificado em aparelho real:** a captura da câmera (o emulador de nuvem não entrega imagem), o flash, o zoom
  e o desempenho no Motorola G24.
