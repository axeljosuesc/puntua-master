"""Prepare a private review queue; no network and no database writes.

Use: python scripts/prepare_question_bank.py <extraction-root> <excel-folder> <private-output>
Requires openpyxl and Pillow. The output must be outside the repository.
"""
import argparse
import collections
import csv
import hashlib
import json
import pathlib
import unicodedata

from PIL import Image
from openpyxl import load_workbook

LETTERS = "ABCD"
AREAS = {
    "Matemáticas": "Matemáticas",
    "Lengua y Literatura": "Lengua y Literatura",
    "Ciencias Sociales": "Ciencias Sociales",
    "Ciencias Naturales": "Ciencias Naturales",
    "Razonamiento abstracto": "Razonamiento Abstracto",
}

def normal(value):
    return " ".join(unicodedata.normalize("NFC", str(value or "")).casefold().split())

def csv_rows(path):
    with path.open(encoding="utf-8-sig", newline="") as handle:
        return list(csv.DictReader(handle))

def area_for(name):
    n = normal(name)
    for area in AREAS:
        if normal(area) in n.replace("_", " "):
            return AREAS[area]
    # Filenames are sometimes written without accents.
    plain = unicodedata.normalize("NFKD", n.replace("_", " "))
    plain = "".join(c for c in plain if not unicodedata.combining(c))
    for area in AREAS:
        key = "".join(c for c in unicodedata.normalize("NFKD", normal(area)) if not unicodedata.combining(c))
        if key in plain:
            return AREAS[area]
    raise ValueError("Componente no reconocido: " + name)

def read_keys(folder):
    index = collections.defaultdict(list)
    counts = collections.Counter()
    for file in sorted(folder.rglob("*.xlsx")):
        area = area_for(file.stem)
        book = load_workbook(file, read_only=True, data_only=True)
        sheet = book["preguntas_csv"]
        for number, row in enumerate(sheet.values, 1):
            if number == 1 or len(row) < 10 or not row[4]:
                continue
            options = [normal(x) for x in row[5:9]]
            answer = str(row[9]).strip().upper()
            level = row[3]
            if answer not in LETTERS or len(answer) != 1 or len(set(options)) != 4 or not all(options) or level not in (1, 2, 3):
                continue
            index[area, normal(row[4]), tuple(sorted(options))].append(
                (options[LETTERS.index(answer)], int(level), file.name + ":" + str(number)))
            counts[area] += 1
        book.close()
    return index, counts

def prepare(root, excel, output, calculation_file=None, reuse_media=False):
    calculations = json.loads(calculation_file.read_text(encoding="utf-8")) if calculation_file else {}
    output.mkdir(parents=True, exist_ok=True)
    assets = output / "media"
    assets.mkdir(exist_ok=True)
    rows = csv_rows(root / "Banco_de_preguntas_UCuenca_2026_clasificado.csv")
    images = csv_rows(root / "indice_imagenes.csv")
    index, counts = read_keys(excel)
    source_images = collections.defaultdict(list)
    inventory = []
    failed_images = []
    cached = {item["source"]:item for item in json.loads((output / "media_inventory.json").read_text(encoding="utf-8"))} if reuse_media else {}
    for picture in images:
        path = (root / picture["ruta_imagen"]).resolve()
        if not path.is_relative_to(root.resolve()) or not path.is_file():
            failed_images.append(picture["ruta_imagen"])
            continue
        try:
            if picture["ruta_imagen"] in cached:
                entry = cached[picture["ruta_imagen"]]
                data = (assets / entry["path"]).read_bytes()
                if hashlib.sha256(data).hexdigest() + ".png" != entry["path"]:
                    raise ValueError("El archivo preparado cambió")
                inventory.append(entry)
                if picture["id_original"]:
                    source_images[picture["id_original"]].append(entry)
                continue
            # PNG is lossless. Preserve dimensions, transparency and formulas.
            from io import BytesIO
            with Image.open(path) as original:
                original.load()
                size = original.size
                buffer = BytesIO()
                original.save(buffer, format="PNG", optimize=True)
            content = buffer.getvalue()
            if path.suffix.lower() == ".png" and path.stat().st_size < len(content):
                content = path.read_bytes()
            digest = hashlib.sha256(content).hexdigest() + ".png"
            if not (assets / digest).exists():
                (assets / digest).write_bytes(content)
            entry = {"path": digest, "width": size[0], "height": size[1],
                     "source": picture["ruta_imagen"], "position": picture["ubicacion"],
                     "review": picture["requiere_revision_visual"], "state": picture["estado_vinculo"]}
            inventory.append(entry)
            if picture["id_original"]:
                source_images[picture["id_original"]].append(entry)
        except (OSError, ValueError):
            failed_images.append(picture["ruta_imagen"])
    queue = []
    seen = collections.Counter((AREAS[r["componente"]], normal(r["enunciado"])) for r in rows)
    report = collections.Counter()
    by_area = collections.defaultdict(collections.Counter)
    for row in rows:
        identifier = row["id_original"]
        area = AREAS[row["componente"]]
        options = {k: row["opcion_" + k.lower()].strip() for k in LETTERS}
        prompt = row["enunciado"].strip()
        media = collections.defaultdict(list)
        problems = []
        for picture in source_images[identifier]:
            location = picture["position"]
            if picture["state"] != "vinculado" or normal(picture["review"]) != "false":
                problems.append("media_requires_review")
                continue
            if location == "enunciado":
                key = "prompt"
            elif location in {"opcion_" + k.lower() for k in LETTERS}:
                key = location[-1].upper()
            else:
                problems.append("media_position_unknown")
                continue
            media[key].append(picture["path"])
        has_images = int(row["cantidad_imagenes_incrustadas"]) > 0
        if has_images and not media:
            problems.append("missing_media")
        if has_images:
            problems.append("visual_review_required")
        if normal(row["requiere_revision"]) not in ("false", "no", "0"):
            problems.append("source_requires_review")
        if row["opcion_e"] or row["opcion_f"] or any(not options[k] and not media[k] for k in LETTERS):
            problems.append("nonstandard_options")
        if len({(normal(options[k]), tuple(media[k])) for k in LETTERS}) != 4:
            problems.append("duplicate_options")
        if prompt and seen[area, normal(prompt)] > 1:
            problems.append("duplicate_prompt")
        if not prompt and not media["prompt"]:
            problems.append("missing_prompt")
        matches = index.get((area, normal(prompt), tuple(sorted(normal(x) for x in options.values()))), [])
        keys = {(answer, level) for answer, level, _ in matches}
        correct = None
        level = None
        references = []
        explanation = None
        if len(keys) == 1 and len(set(normal(x) for x in options.values())) == 4 and all(options.values()):
            answer, level = next(iter(keys))
            correct = next(k for k in LETTERS if normal(options[k]) == answer)
            references = [reference for _, _, reference in matches]
            report["exact_excel_keys"] += 1
            by_area[area]["exact_excel_keys"] += 1
        elif len(keys) > 1:
            problems.append("conflicting_excel_keys")
        checked = calculations.get(identifier) if not has_images else None
        if checked and (checked.get("expectedPrompt") != prompt or checked.get("expectedOptions") != options or checked.get("correct") not in tuple(LETTERS)):
            problems.append("review_source_changed")
            checked = None
        if checked:
            if correct and checked["correct"] != correct:
                problems.append("calculation_conflicts_with_excel")
            else:
                correct = checked["correct"]
                explanation = checked["explanation"]
                if level is None and checked.get("level") in (1, 2, 3) and checked.get("difficultyJustification"):
                    level = checked["level"]
                references.append(checked.get("difficultyJustification", ""))
                report["independent_calculations"] += 1
                by_area[area]["independent_calculations"] += 1
        if correct is None:
            problems.append("correct_answer_unverified")
        if level is None:
            problems.append("difficulty_unverified")
        # A match corroborates the transcription but not the answer's accuracy.
        if not checked:
            problems.append("academic_validation_required")
        if not problems:
            state = "approved"
        else:
            state = "pending"
        report[state] += 1
        by_area[area][state] += 1
        if has_images:
            report["visual_questions"] += 1
            by_area[area]["visual_questions"] += 1
        for reason in set(problems):
            report[reason] += 1
        queue.append({"sourceKey": "ucuenca-2026:" + identifier, "sourceReference": row["referencia_pdf"],
                      "area": area, "topic": row["tema"], "subtopic": row["subtema"],
                      "proposedDifficulty": row["dificultad"], "level": level, "prompt": prompt,
                      **options, "correct": correct, "explanation": explanation, "media": {k:v for k,v in media.items() if v},
                      "reviewStatus": state, "reviewReference": "; ".join(references + ([explanation] if explanation else [])),
                      "reasons": sorted(set(problems)), "notes": row["observacion"]})
    def dump(name, value):
        (output / name).write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")
    dump("review_queue.json", queue)
    dump("approved_candidates.json", [row for row in queue if row["reviewStatus"] == "approved"])
    dump("media_inventory.json", inventory)
    dump("report.json", {"total":len(rows), "unique_source_ids":len({r["id_original"] for r in rows}),
                         "excel_rows":dict(counts), "indexed_images":len(images), "processed_images":len(inventory),
                         "unique_optimized_images":len(list(assets.glob("*.png"))),
                         "failed_images":failed_images, "summary":dict(report), "by_area":by_area})
    print(json.dumps({"total":len(rows), "summary":dict(report), "images":len(inventory), "failed_images":len(failed_images)}, ensure_ascii=False))

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=pathlib.Path)
    parser.add_argument("excel", type=pathlib.Path)
    parser.add_argument("output", type=pathlib.Path)
    parser.add_argument("--calculations", type=pathlib.Path)
    parser.add_argument("--reuse-media", action="store_true", help="Reutilizar el manifiesto preparado anteriormente para la misma edición del banco")
    args = parser.parse_args()
    repository = pathlib.Path(__file__).resolve().parent.parent
    if args.output.resolve().is_relative_to(repository):
        parser.error("El banco de revisión debe permanecer fuera del repositorio")
    prepare(args.root, args.excel, args.output, args.calculations, args.reuse_media)
