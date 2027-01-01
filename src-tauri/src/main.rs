// `dev` is the version that runs next to its dev server, in a terminal.
#![cfg_attr(not(dev), windows_subsystem = "windows")]

fn main() {
    orb_lib::run()
}
