# Cómo se hace el banco de Cruzao

Se ejecuta en una carpeta vacía fuera del repositorio (baja unos 120 MB), con Python 3 y sin dependencias:

```bash
T=/ruta/a/packages/crossword-engine/tools
bash $T/0-descargar.sh
python3 $T/1-wikcionario.py
python3 $T/2-definiciones.py > /dev/null
python3 $T/3-datos.py > /dev/null
python3 $T/4-escribir.py /ruta/a/packages/crossword-engine/src/open-bank.ts
```

Se descartan definiciones vulgares, despectivas, anticuadas o regionales (salvo las dominicanas), las que contienen la respuesta y las palabras casi sin uso. Después de regenerarlo hay que aumentar `BANK_VERSION`.
