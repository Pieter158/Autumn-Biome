import os
import shutil
import stat
import errno
import json
from base64 import b64encode

def get_base64_dir(config):
    data: dict = config.dict()
    data["files"] = list()

    for dirpath, dirnames, filenames in os.walk(config.world_dir, topdown=True):
        dirnames.sort(key=os.path.normcase)
        filenames.sort(key=os.path.normcase)

        for filename in filenames:
            filepath = os.path.join(dirpath, filename)
        
            data["files"].append(dict(
                name=os.path.normcase(os.path.relpath(filepath, config.world_dir)),
                size=os.stat(filepath).st_size,
            ))

    return b64encode(json.dumps(data, default=lambda x: str(x)).encode())

def empty_dir(path: str):
    for filename in os.listdir(path):
        file_path = os.path.join(path, filename)
        if os.path.isfile(file_path) or os.path.islink(file_path):
            os.unlink(file_path)
        elif os.path.isdir(file_path):
            shutil.rmtree(file_path, onerror=handleRemoveReadonly)

def handleRemoveReadonly(func, path, exc):
    excvalue = exc[1]
    if func in (os.rmdir, os.remove) and excvalue.errno == errno.EACCES:
        remove_readonly(path)
        func(path)
    else:
        raise

def remove_readonly(path: str):
    os.chmod(path, stat.S_IRWXU| stat.S_IRWXG| stat.S_IRWXO) # 0777
