from ipaddress import IPv4Address, IPv4Network
import json

FIELDS = {"src", "dst", "protocol", "port", "direction", "state"}
CHOICES = {"protocol": ("tcp", "udp"), "direction": ("in", "out"),
           "state": ("new", "established", "related", "invalid")}


def validate(fields, rule=False):
    if not fields.keys() <= FIELDS or (not rule and fields.keys() != FIELDS):
        raise ValueError("Unsupported or missing field")
    for key, value in fields.items():
        if key in CHOICES and value not in CHOICES[key]:
            raise ValueError(key)
        if key == "port" and (type(value) is not int or not 1 <= value <= 65535):
            raise ValueError(key)
        if key in ("src", "dst"):
            if not isinstance(value, str):
                raise ValueError(key)
            (IPv4Network if rule else IPv4Address)(value)


def simulate(policy, packet):
    validate(packet)
    trace = []
    if set(policy) != {"default", "rules"} or policy["default"] not in ("allow", "deny"):
        return "unknown", trace
    for i, rule in enumerate(policy["rules"], 1):
        try:
            match = rule["match"]
            validate(match, True)
            if set(rule) != {"match", "action"} or rule["action"] not in ("allow", "deny"):
                raise ValueError()
        except (ValueError, TypeError, KeyError, AttributeError):
            return "unknown", trace + [(i, "unsupported")]
        missed = [k for k, v in match.items() if not (
            IPv4Address(packet[k]) in IPv4Network(v) if k in ("src", "dst") else packet[k] == v)]
        trace.append((i, missed or "matched"))
        if not missed:
            return rule["action"], trace
    return policy["default"], trace + [("default", policy["default"])]


if __name__ == "__main__":
    with open("config.example.json") as stream:
        print(json.dumps(simulate(**json.load(stream))))
