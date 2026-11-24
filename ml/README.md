---
title: Wildlife ML
emoji: 🦉
colorFrom: green
colorTo: gray
sdk: docker
app_port: 7860
pinned: false
---

# Wildlife ML service

Species suggestions (BioCLIP) and a "does this photo show wildlife" check (CLIP ViT-B-32) for the Wildlife Sighting Map. Both run on the CPU.

The block at the top of this file is read by Hugging Face Spaces. See the main README for how to deploy and run it.

- `POST /predict`: needs `Authorization: Bearer <ML_API_KEY>` when `ML_API_KEY` is set
- `GET /health`: shows whether the models are loaded
