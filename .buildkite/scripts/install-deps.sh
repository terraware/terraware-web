#!/bin/bash
# Most scripts start by installing system-level dependencies by running this script. Since each
# build step can potentially run on a freshly-created host, we need to make sure the necessary
# system packages are installed.

set -euo pipefail

install_node() {
    local node_version
    node_version=$(<"$(dirname "${BASH_SOURCE[0]}")/../../.nvmrc")
    node_version=${node_version%%.*}
    if ! command -v node &>/dev/null || ! node --version | grep -q "^v${node_version}\."; then
        echo "Installing Node.js ${node_version}..."
        curl -fsSL "https://rpm.nodesource.com/setup_${node_version}.x" | sudo bash -
        sudo dnf install -y --allowerasing "nodejs-${node_version}.*"
        hash -r
    fi
    if ! command -v corepack &>/dev/null; then
        local npm_bin shim
        npm_bin="$(sudo npm prefix --global)/bin"
        for shim in corepack yarn yarnpkg pnpm pnpx; do
            if [[ -L "$npm_bin/$shim" && ! -e "$npm_bin/$shim" &&
                "$(readlink "$npm_bin/$shim")" == */corepack/dist/"$shim.js" ]]; then
                sudo rm -- "$npm_bin/$shim"
            fi
        done
        local corepack_version
        corepack_version=$(<"$(dirname "${BASH_SOURCE[0]}")/../../.corepack-version")
        sudo npm install --global --force "corepack@$corepack_version"
    fi
    sudo corepack enable yarn
}

install_jq() {
    if command -v jq &>/dev/null; then
        return
    fi
    echo "Installing jq..."
    sudo dnf install -y jq
}

install_rsync() {
    if command -v rsync &>/dev/null; then
        return
    fi
    echo "Installing rsync..."
    sudo dnf install -y rsync
}

install_playwright_system_deps() {
    echo "Installing Playwright system dependencies..."
    # Install chromium-headless-shell system dependencies on Amazon Linux 2023
    sudo dnf install -y \
        atk \
        at-spi2-atk \
        cups-libs \
        libdrm \
        libXcomposite \
        libXdamage \
        libXfixes \
        libXrandr \
        mesa-libgbm \
        nss \
        pango \
        xorg-x11-server-Xvfb \
        alsa-lib \
        libxkbcommon \
        || true
}

echo "--- :linux: Install system packages"

for arg in "$@"; do
    case "$arg" in
        --node)             install_node ;;
        --jq)               install_jq ;;
        --rsync)            install_rsync ;;
        --playwright)       install_playwright_system_deps ;;
        *)
            echo "Unknown argument: $arg"
            exit 1
            ;;
    esac
done
