set dotenv-load

build_extension:
	web-ext sign -s extension/ --channel unlisted
	mkdir -p ./generated
	mv ./web-ext-artifacts/*.xpi ./generated/nvim-browseredit@l3mon4.de.xpi

install_debug_native_app_json:
	#!/usr/bin/env bash
	script=$(nix build .#debug-app --print-out-paths)

	install -Dm755 "$script"/nvim-browseredit-native ./build/script
	sed -i "s#NATIVE_ROOT#$(pwd)/native-app#" ./build/script

	tmpfile=$(mktemp)
	echo "debug native.json is at $tmpfile"
	cp ./native-app/nvim_browseredit_native.json "$tmpfile"
	sed -i "s#PLACEHOLDER#$(pwd)/build/script#" "$tmpfile"
	touch ~/.mozilla/native-messaging-hosts/nvim_browseredit_native.json
	sudo mount --bind "$tmpfile" ~/.mozilla/native-messaging-hosts/nvim_browseredit_native.json

uninstall_debug_native_app_json:
	sudo umount ~/.mozilla/native-messaging-hosts/nvim_browseredit.json

clean:
	rm ./build/script
	rm ~/.mozilla/native-messaging-hosts/nvim_browseredit_native.json
