# GameSir G8+ (Galileo) Bluetooth: LED 5% / off

*[English below](#english)*

Um patch de **1 byte** no firmware oficial **2.20** do **GameSir G8+ Bluetooth** que muda os dois níveis de brilho
do LED (botão principal e, no cabo USB, o LED do botão M):

| Modo | Firmware original | Com este patch |
|---|---|---|
| Normal | 100% | **5%** (o mesmo brilho do antigo modo fraco) |
| Modo fraco (**M + "+" por 5 s**) | 5% | **Apagado** |

O atalho continua o mesmo (**segure M + "+" por 5 segundos** para alternar), e o modo escolhido continua salvo
quando o controle é desligado. Vale para todos os modos (Xbox, DS4, Android) e conexões (Bluetooth e USB).

> **Use por sua conta e risco.** Gravar firmware modificado pode deixar o controle inutilizável e não tem
> garantia. Foi testado em **um** controle. Este projeto não tem relação com a GameSir.

## O que você precisa

- **GameSir G8+ Bluetooth** (não o MFi com cabo) com o firmware **2.20**.
- O firmware oficial **2.20** da GameSir (`g8-bluetooth-firmware-2.20.zip`, ou o `ota.bin` de dentro dele).
  Ele **não** vem neste repositório: é da GameSir. O script só aceita o arquivo oficial exato
  (sha256 do `ota.bin`: `8e5d2d0c49eecbc9e9bad78adf11e9e43a501c088693c9fdd4eea46978768160`).
- [Node.js](https://nodejs.org) (qualquer versão recente; nenhum pacote extra).
- O app da GameSir no celular, para instalar o arquivo.

## Como usar

1. Baixe este repositório (**Code → Download ZIP**) e descompacte.
2. Coloque o `g8-bluetooth-firmware-2.20.zip` oficial na mesma pasta.
3. Abra um terminal nessa pasta e rode:

   ```
   node build.js g8-bluetooth-firmware-2.20.zip
   ```

   Ele gera `g8-bluetooth-firmware-2.30.zip`. O número 2.30 é só para o app da GameSir aceitar o arquivo como
   uma versão mais nova que a 2.20.
4. Copie o `g8-bluetooth-firmware-2.30.zip` para o celular.
5. No app da GameSir, faça a atualização de firmware escolhendo **arquivo local** e selecione esse zip.
   Deixe o controle ligado e perto do celular até terminar.
6. Se o controle estava pareado com algum aparelho, remova o pareamento antigo e pareie de novo.

Pronto: o LED já começa em 5%. Segure **M + "+" por 5 segundos** para apagar e de novo para voltar aos 5%.

## Voltar ao original

O app só instala uma versão maior que a última instalada. Renomeie o zip **oficial** (sem descompactar) para
uma versão maior, por exemplo `g8-bluetooth-firmware-2.31.zip`, e instale como arquivo local.

Se o controle parar de responder: com ele ligado, segure **screenshot + Start por ~1 s** (modo de recuperação,
luz azul clara piscando) e atualize pelo app da GameSir. Não há garantia de que a recuperação funcione em todos
os casos.

## Efeitos colaterais

- Nada além do LED muda: entrada, sticks, Bluetooth, USB, vibração e modos são os do firmware original.
  A instrução trocada tem o mesmo tamanho e o mesmo tempo de execução.
- No modo **apagado**, as indicações pela luz (pareamento piscando, cor do modo, carregamento, bateria fraca)
  também ficam apagadas. Volte para 5% quando precisar vê-las.
- Em 5% cada cor tem só 4 níveis, então efeitos de fade aparecem em degraus. É igual ao modo fraco original.

## Como funciona

Endereços na imagem descriptografada (endereço = offset no arquivo + `0x1E00000`). O chip é Jieli (CPU pi32v2).

- A tarefa que desenha os 8 LEDs (`0x1E13626`..`0x1E13820`) calcula cada canal de cor como `cor >> 2` e grava o
  resultado no buffer que vai para o hardware.
- Com o modo fraco ligado (flag salva, alternada pelo combo M + "+"), a função `0x1E12DF0` aplica
  `(x >> 4) & 0x0F0F0F` por cima: no total `cor >> 6`, os "5%" originais.
- O patch troca `r1 = r1 >> 2` por `r1 = r1 >> 6` em `0x1E137AC` (`91 a2` → `91 a6`). O modo normal passa a dar
  `cor >> 6` (o antigo 5%) e o modo fraco `(cor >> 6) >> 4` = 0.

O patch fica em [`patch/edits_led_dim.txt`](patch/edits_led_dim.txt), no formato `offset:bytes` do
controller-mod-tool, e pode ser combinado com os mods de lá. O [`build.js`](build.js) descriptografa o firmware,
aplica o patch, recalcula os CRCs, criptografa de novo e confere que nenhum outro byte mudou.

## Créditos

- **[jun182/controller-mod-tool](https://github.com/jun182/controller-mod-tool)** (MIT): todo o trabalho de base
  do firmware do G8+ (criptografia, formato do arquivo, CRCs, formato dos patches e o método de instalação pelo
  app). O `build.js` é uma adaptação em Node do `g8fw.py` desse projeto. Se você quer mais mods (botões traseiros
  independentes, velocidade de entrada, suavização dos sticks, botão de screenshot etc.), use o projeto original.
- **[enij90/legion-g9-firmware](https://github.com/enij90/legion-g9-firmware)**: o trabalho no Lenovo Legion G9
  (mesma família de chips Jieli) em que o controller-mod-tool se baseou.
- A Jieli, pelo toolchain pi32v2 usado para desmontar o firmware e montar a instrução nova.

## Licença

MIT, como o projeto original. Veja [LICENSE](LICENSE).

---

## English

A **1-byte** patch for the official **GameSir G8+ Bluetooth** firmware **2.20** that changes the two LED
brightness levels (main button, plus the M button LED when on USB): normal **100% → 5%**, dim mode
(**hold M + "+" for 5 s**) **5% → off**. The shortcut and the saved setting work as before, in every mode
and connection. **Use at your own risk**: tested on one controller. Not affiliated with GameSir.

**Use:** get the official `g8-bluetooth-firmware-2.20.zip` from GameSir (not included here), install
[Node.js](https://nodejs.org), then run `node build.js g8-bluetooth-firmware-2.20.zip`. Copy the resulting
`g8-bluetooth-firmware-2.30.zip` to your phone and install it with the GameSir app as a **local file**.
To go back, rename the official zip to a higher version (e.g. `2.31`) and install it the same way.
Recovery: hold **screenshot + Start ~1 s** and update with the GameSir app.

**How it works:** the LED render task outputs each colour channel as `colour >> 2`; the dim flag adds
`>> 4` (`0x1E12DF0`). The patch changes `r1 = r1 >> 2` to `r1 = r1 >> 6` at `0x1E137AC`, so normal = old
dim level and dim = 0. In the off mode the status light (pairing, mode, charging) is off too.

**Credits:** built on [jun182/controller-mod-tool](https://github.com/jun182/controller-mod-tool) (MIT):
firmware format, crypto, CRCs and the app install method; `build.js` is a Node port of its `g8fw.py`.
That project in turn credits [enij90/legion-g9-firmware](https://github.com/enij90/legion-g9-firmware).
