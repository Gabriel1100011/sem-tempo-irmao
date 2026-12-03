# Sem Tempo, irmão! 🚗💨

Protótipo mobile-first vertical de corrida infinita em rodovia de **5 faixas**, otimizado para **120 FPS** e baixíssimo input lag, com troca de faixa magnética e elástica em português brasileiro informal.

## Destaques
- **Física Magnética (240 Hz fixo + interpolação)**: troca de faixa instantânea com overshoot elástico e quique nas muretas laterais.
- **Controles configuráveis**: **Toque (Esq / Dir)** como padrão em frame zero (`pointerdown`) ou **Arraste** contínuo (`pointerrawupdate`), além de teclado (`←`/`→` ou `A`/`D`).
- **Ciclo Pôr do Sol → Madrugada → Amanhecer**: comece no pôr do sol, atravesse a madrugada com faróis e iluminação rodoviária e ganhe **+2.500 PTS** (escalando por noite) ao sobreviver até amanhecer.
- **3 carros brasileiros icônicos selecionáveis**: **Uno Rebaixado** (sem escada), **Fusca Velho** e **Caminhonete 80s**.
- **Áudio procedural (Web Audio API)**: sem arquivos externos, com som de troca de faixa, raspadas (*"PASSOU RASPANDO!"*, *"TROCOU TINTA!"*, *"POR UM FIO!"*), buzinada e amanhecer.

## Rodar localmente

```bash
python3 -m http.server 8095 --directory . --bind 0.0.0.0
```

Abra `http://127.0.0.1:8095` no desktop ou `http://<SEU-IP-LOCAL>:8095` no celular.

## Testes automatizados

```bash
node --test tests/*.test.js
```
