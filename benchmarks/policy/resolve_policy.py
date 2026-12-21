"""Resolve the two local fixtures with Sema Core. No registry writes."""
import json
from sema.core.hashing import generate_sema_hash, vocabulary_root
from sema.core.handshake import decide_handshake, HandshakeMode

rules = [
    "Permit a retry exactly when its positive cost plus settled spend plus all outstanding holds fits the cap.",
    "Permit a retry exactly when its positive cost plus settled spend plus all outstanding holds fits the cap and there are no outstanding holds.",
]
ids = [generate_sema_hash({"handle": "VigilRetry", "invariants": [rule]}) for rule in rules]
versions = []
for rule, identity in zip(rules, ids):
    verdict = decide_handshake(
        available=True, presented_hash=ids[0]["hash"], canonical_stub=identity["stub"],
        canonical_full=identity["hash"], mode=HandshakeMode.STRICT,
    )
    versions.append(dict(rule=rule, reference=identity["full_id"], handshake=verdict.value))
print(json.dumps(dict(root=vocabulary_root(i["hash"] for i in ids), versions=versions), indent=2))
