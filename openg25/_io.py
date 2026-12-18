"""Read the supported archives without extracting them to disk."""
import gzip
import zipfile

LIMIT = 512 * 1024**2


def _open(path, stack):
    f = stack.enter_context(open(path, "rb"))
    magic = f.read(4)
    f.seek(0)
    if magic.startswith(b"PK"):
        archive = stack.enter_context(zipfile.ZipFile(f))
        files = [info for info in archive.infolist()
                 if not info.is_dir() and not info.filename.startswith("__MACOSX/")]
        if len(files) != 1 or files[0].file_size > LIMIT:
            raise ValueError("Choose one text file inside a ZIP, up to 512 MiB.")
        return stack.enter_context(archive.open(files[0]))
    if magic.startswith(b"\x1f\x8b"):
        return stack.enter_context(gzip.GzipFile(fileobj=f))
    return f
