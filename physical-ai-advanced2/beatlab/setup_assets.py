from pathlib import Path
from subprocess import run


REPOSITORY = "https://github.com/google-deepmind/mujoco_menagerie.git"
REVISION = "526cc497b73413ecd990200b926be9357c6e6b26"
VENDOR = Path(__file__).resolve().parent / "vendor"


def git(*args):
    run(["git", "-C", str(VENDOR), *args], check=True)


def main():
    VENDOR.mkdir(exist_ok=True)
    git("init")
    git("config", "remote.origin.url", REPOSITORY)
    git("config", "remote.origin.promisor", "true")
    git("config", "remote.origin.partialclonefilter", "blob:none")
    git("fetch", "--filter=blob:none", "--depth=1", "origin", REVISION)
    git("sparse-checkout", "set", "franka_emika_panda")
    git("checkout", "--detach", "FETCH_HEAD")


if __name__ == "__main__":
    main()
