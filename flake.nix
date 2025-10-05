{
  description = "nix flake for nvim-browseredit.";

  inputs = {
    nixpkgs-unstable.url = "github:NixOS/nixpkgs/nixpkgs-unstable";
    flake-utils.url = "github:numtide/flake-utils";
  };

  outputs = { self, flake-utils, ... }@inputs : flake-utils.lib.eachDefaultSystem(system: let
    pkgs = import inputs.nixpkgs-unstable { inherit system; };
  in {
    packages = let
      native_script = pkgs.writers.writePython3Bin
        "nvim-browseredit-native"
        {
          makeWrapperArgs = [
            "--set" "NVIM_CONNECT_SCRIPT" ./native-app/connect.lua
            "--set" "PATH" (pkgs.lib.makeBinPath (with pkgs; [foot neovim]))
          ];
        }
        (builtins.readFile ./native-app/app.py);
    in {
      extension = pkgs.stdenv.mkDerivation {
        pname = "nvim-browseredit";
        version = "0.0.2";
        src = ./generated;
        phases = ["unpackPhase" "installPhase"];
        installPhase = ''
          # fixed string from home-manager.
          dst="$out/share/mozilla/extensions/{ec8030f7-c20a-464f-9b0e-13a3a9e97384}"
          install -DT "$src/nvim-browseredit@l3mon4.de.xpi" "$dst/nvim-browseredit@l3mon4.de.xpi"
        '';
      };
      debug-app = pkgs.runCommand "nvim-browseredit-native-debug" {}
      # bash
      ''
          install -d "$out"
          printf "#!/usr/bin/env bash\nexport NVIM_CONNECT_SCRIPT=NATIVE_ROOT/connect.lua\n${pkgs.python3}/bin/python NATIVE_ROOT/app.py" > "$out"/nvim-browseredit-native
      '';
      native-app = pkgs.stdenv.mkDerivation {
        pname = "nvim-browseredit-native";
        version = "0.0.1";

        src = ./native-app;

        installPhase = ''
          substituteInPlace nvim-browseredit-native.json \
            --replace PLACEHOLDER ${native_script}/bin/nvim-browseredit-native

          install -Dt $out/lib/mozilla/native-messaging-hosts nvim-browseredit-native.json
        '';
      };
    }; 
    devShells.default = pkgs.mkShell {
      packages = with pkgs; [
        web-ext
        just
      ];
    };
  });
}
