"""Generate a private, batched SQL import. Simulation is the default.

The SQL output contains correct answers. Keep it outside Git, and execute only
on a local database until the administrator explicitly approves production.
"""
import argparse
import json
import pathlib
import uuid

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidates", type=pathlib.Path)
    parser.add_argument("output", type=pathlib.Path)
    parser.add_argument("--apply", action="store_true", help="Generar escritura para una base de pruebas o un despliegue ya autorizado")
    parser.add_argument("--batch-size", type=int, default=100)
    args = parser.parse_args()
    repo = pathlib.Path(__file__).resolve().parent.parent
    if args.output.resolve().is_relative_to(repo):
        parser.error("La salida privada debe quedar fuera de Git")
    if not 1 <= args.batch_size <= 500:
        parser.error("El lote debe contener de 1 a 500 preguntas")
    rows = json.loads(args.candidates.read_text(encoding="utf-8"))
    if not isinstance(rows, list):
        parser.error("La entrada debe ser una lista")
    approved = [r for r in rows if r.get("reviewStatus") == "approved"]
    active = {"Matemáticas", "Lengua y Literatura", "Ciencias Sociales", "Ciencias Naturales"}
    if any(row.get("media") or row.get("imageUrl") or row.get("area") not in active for row in approved):
        parser.error("Este importador solo admite preguntas de texto de los cuatro componentes activos")
    statements = ["begin;"]
    for start in range(0, len(approved), args.batch_size):
        body = json.dumps(approved[start:start+args.batch_size], ensure_ascii=False)
        tag = "$bank_" + uuid.uuid4().hex + "$"
        statements.append("select status, reason, count(*) from jsonb_to_recordset("
                          "puntua_quiz_private.import_questions(" + tag + body + tag + "::jsonb,"
                          + ("false" if args.apply else "true") + ")) as result(status text,reason text)"
                          " group by status,reason order by status,reason;")
    statements.append("commit;" if args.apply else "rollback;")
    args.output.write_text("\n".join(statements) + "\n", encoding="utf-8")
    print(f"{len(approved)} aprobadas, {len(rows)-len(approved)} omitidas. Modo: {'escritura' if args.apply else 'simulación'}.")

if __name__ == "__main__":
    main()
