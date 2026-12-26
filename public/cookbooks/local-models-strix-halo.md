---
title: Thirty local models on one 128 GB box
description: llama.cpp over Vulkan on a Ryzen AI Max+ 395, one server that loads whichever model you ask for.
needs: A Strix Halo machine with 128 GB, Debian 13, a free weekend and about 1 TB for the lot
updated: 2026-12-26
---

What decides which models a machine can run is how much memory its GPU can reach, and with unified memory that's most of the machine. The box here is a Minisforum MS-S1 Max with 128 GB and about 100 GB of it given to the GPU. This is the setup from the [Anchor lab](https://github.com/Anchor-Terminal/anchorlab/blob/main/MODELS.md), shortened.

## What to expect

Memory bandwidth is 256 GB/s and a dense model reads all of itself for every token, so big dense models are slow here. Mixture-of-experts models only read their active part, and those are the ones to run. These are estimates for one stream worked out from the bandwidth, not measurements.

| Model | File | Estimate |
| --- | --- | --- |
| gpt-oss-120b, MXFP4 | 63.4 GB | 58 tokens/s |
| Gemma 4 26B A4B, Q4_0 QAT | 14.4 GB | 58 tokens/s |
| GLM-4.7-Flash, Q8_0 | 31.8 GB | 52 tokens/s |
| Qwen3.6-35B-A3B, Q8_0 | 36.9 GB | 52 tokens/s |
| Qwen3.5-122B-A10B, Q4_K_M | 74.2 GB | 27 tokens/s |
| Gemma 4 31B (dense), Q4_0 QAT | 17.7 GB | 8 tokens/s |

The last two lines are the whole argument. The 31B dense model is a quarter of the size of the 122B and about three times slower.

## Give the GPU the memory

In `/etc/default/grub`, add this to `GRUB_CMDLINE_LINUX_DEFAULT`, then run `update-grub` and reboot.

```
amdgpu.gttsize=102400 ttm.pages_limit=26214400 ttm.page_pool_size=26214400
```

Debian 13's own kernel and Mesa are too old for the chip, so take both from backports.

```sh
apt install -t trixie-backports linux-image-amd64 firmware-amd-graphics
apt install -t trixie-backports mesa-vulkan-drivers vulkan-tools
vulkaninfo --summary    # look for AMD Radeon (RADV ...)
```

## Build llama.cpp

```sh
apt install build-essential cmake git libssl-dev libvulkan-dev glslc spirv-headers
git clone --depth 1 https://github.com/ggml-org/llama.cpp
cd llama.cpp
cmake -B build -DGGML_VULKAN=ON -DCMAKE_BUILD_TYPE=Release
cmake --build build -j"$(nproc)"
cmake --install build --prefix /usr/local
ldconfig
llama-server --list-devices    # Vulkan0, with about 100 GB
```

## One server, many models

Router mode is one `llama-server` that loads the model a request names and unloads the one before. The models live in an ini file.

```ini
; /etc/llama/models.ini
version = 1

[*]
np = 1
ngl = all
jinja = true
fit-ctx = 65536

[gpt-oss-120b]
model = /srv/models/openai/gpt-oss-120b/gpt-oss-120b-mxfp4.gguf

[gemma-4-26b-a4b]
model = /srv/models/google/gemma-4-26b-a4b/gemma-4-26b-a4b-q4_0.gguf
```

The keys are `llama-server` flags without the dashes, and `[*]` applies to every model. `fit-ctx` is the smallest context a model may get. Above that, llama.cpp gives each one what fits.

```sh
llama-server --models-preset /etc/llama/models.ini --models-max 1 --host 127.0.0.1 --port 8080
```

Change the paths to the files you downloaded. Then ask for one by name and it's there after the load.

```sh
curl -s http://127.0.0.1:8080/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -d '{"model":"gpt-oss-120b","messages":[{"role":"user","content":"Ce făcuși azi?"}]}'
```

## Run it as a service that can't phone home

Its own user, this machine only, nothing writable but its state directory. Models are downloaded beforehand by a person.

```ini
[Service]
User=llama
SupplementaryGroups=render video
ExecStart=/usr/local/bin/llama-server --models-preset /etc/llama/models.ini --models-max 1 --host 127.0.0.1 --port 8080
StateDirectory=llama
Restart=on-failure
ProtectSystem=strict
ProtectHome=yes
NoNewPrivileges=yes
IPAddressDeny=any
IPAddressAllow=localhost
LimitMEMLOCK=infinity
```

## Before you download 1 TB

- Put the models on their own volume. A full `/var` takes the machine down with it.
- Check every file against its SHA-256. A truncated GGUF loads often enough to waste an afternoon.
- Write your own ten test questions with known answers and run every model through them three times. A model that's right once in three is the expensive kind of wrong.
