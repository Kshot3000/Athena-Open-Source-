"""Command line:  python -m athena <command>

  eval               score the current playbook, change nothing
  eval-semantic      score the lab subject on the semantic suite
  eval-adversarial   score the lab subject on the adversarial suite
  eval-triage        score the lab subject on the ticket-triage suite
  eval-semantic-hard score the lab subject on the keyword-free frontier suite
  eval-sealed-r1     score sealed round 1 train (holdout only when the
                     revealed file is present and hash-verified)
  eval-codefix       score buggy vs reference code-fix cases (one candidate
                     fix with --candidate <file> --case <id>)
  eval-security      score the Aegis security suite (attacks flag, work passes)
  eval-model         score a registry model (athena/models.json) on the battery
  eval-model-security score a registry model's own Aegis compliance (AEGIS-MODEL-1)
  improve            run self-improvement cycles until one is rejected / none help
  lab                run lab cycles, or score one candidate (--candidate <file>)
  demo               handle one task end-to-end (offline mock model unless keys set)
  security           print the Aegis security instruction pack
  security-screen    screen one text for injection, secret-fishing and
                     credential shapes
  scan               Aegis Scan: audit one file (verdict + findings;
                     exit 0 clean / 1 suspicious / 2 malicious / 3 refused)
  eval-scan          score the Aegis Scan corpus (optional [--cases <file>])
  doctor             check the committed registry's local model end-to-end
                     (endpoint, served model, env, chat round-trip)
  serve              expose one local registry model via an authenticated
                     same-device API ([--model <id>] [--port <n>] [--registry <file>])
  session-proof      run an end-to-end Agent session on the registry
                     default and write the transcript
                     (optional [--out <file>]; credential-shaped
                     paths are refused)
  license-keygen     generate the license signing key (seller only;
                     --out <seed-file>) and print the public key
  license-mint       mint a license token (--key <seed-file>
                     --email <buyer> --days <n> [--plan <name>])
  license-verify     verify a license token ([--pubkey <base64url>];
                     default is the production key in athena/license.py)
  seal               create a sealed-round manifest for a holdout file
                     (optional [--round <id>]; default is the API's GROW-2)
  seal-verify        verify a revealed holdout file against its manifest
  council            show the council board + leaderboard (claim/complete/add)
  watch              index a timestamped transcript (JARVIS-WATCH-1):
                     summary, --find <words>, --at <timestamp>,
                     or --condense <n> extractive pitch lines
  research           brief collected research items (RESEARCH-BRIEF-1):
                     last --days <n> up to --now <date>, Aegis-screened,
                     sources/dates/engagement shown, all unverified
  research-collect   collect from a keyless source, then brief it
                     (RESEARCH-COLLECT-HN-1): hn <query...>
                     [--days <n>] [--now <date>] [--limit <n>]
                     [--fetch <n>] [--out <file>]; the only research
                     command that touches the network, no key needed
  models             list the model registry (athena/models.json)
  lessons            print active lessons (what Athena has actually learned)
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

from .agent import Agent
from .evals import evaluate_all
from .improver import run_until_stable

ROOT = Path(__file__).resolve().parent.parent


def _usage_error(message: str) -> int:
    """A CLI user error: print the line, return the usage exit code
    (2, the same code an unknown command returns). User errors are
    not crashes - no branch may answer one with a traceback."""
    print(message)
    return 2


def _candidate_shown(path: str) -> str:
    """The candidate path as it may be printed: itself, or withheld.

    Both candidate flows (lab, eval-codefix) interpolated the raw
    user-supplied path into their not-found / could-not-read / success
    lines, so a credential pasted as the filename was reprinted (and,
    for lab, persisted via log_submission, which now screens itself
    in council). scan_output keeps placeholder exemptions; a clean
    path still names itself so operators can fix typos, and a readable
    credential-shaped file still runs - only its name is withheld.
    Control/format characters are escaped in place
    (CLI-PATH-TERMINAL-1, #296): a filename carrying ESC or a
    newline otherwise reached the terminal raw on the not-found
    and success lines and could forge a standalone line - the
    _terminal_escaped treatment the sibling helpers got in
    #276/#280/#288/#290/#292/#294. _terminal_escaped is defined
    below this helper; the call resolves at runtime.
    """
    from .council import (WITHHELD_CANDIDATE_PATH,
                          candidate_path_carries_credential_shape)

    if candidate_path_carries_credential_shape(path):
        return WITHHELD_CANDIDATE_PATH
    return _terminal_escaped(path)


def _candidate_read_error(path: str, e: Exception) -> str:
    """The could-not-read line for a candidate file.

    An OSError's default string embeds the filename, so when the path
    is withheld the raw exception goes with it and only strerror (or a
    plain 'unreadable') is kept - the scan CLI's treatment. Since
    #296 the same branch also covers an escaped path (shown differs
    from the raw path): the raw exception would reintroduce the
    filename's raw control characters, so only strerror survives
    and the escaped name is what prints.
    """
    shown = _candidate_shown(path)
    if shown == path:
        return f"candidate file could not be read: {path}: {e}"
    reason = getattr(e, "strerror", None) or "unreadable"
    return f"candidate file could not be read: {shown}: {reason}"


WITHHELD_UNKNOWN_ARGUMENT = (
    "Aegis withheld this argument: it carries a "
    "credential-shaped value.")


def _unknown_arg_shown(tok: str) -> str:
    """The unknown argument as it may be printed: itself, or withheld.

    Both shared usage-error helpers (_no_extra_args and
    _flag_args_error) interpolated the offending token verbatim, so
    a credential pasted as a stray positional - `lab <secret-path>`
    without --candidate, or an extra token after a flag pair - was
    reprinted at exit 2 on every command using those helpers
    (CLI-UNKNOWN-ARG-SECRET-1, #251). scan_output keeps placeholder
    and format-discussion exemptions; a clean token still names
    itself so operators can fix typos. A known flag's VALUE never
    reaches this echo - value flags consume their value as a pair -
    and the duplicate-flag line only ever names a known flag.
    Control/format characters are escaped in place
    (CLI-PATH-TERMINAL-1, #296), the _terminal_escaped treatment:
    a stray token carrying ESC or a newline otherwise forged a
    standalone line on every usage error using these helpers.
    """
    from .security import scan_output

    if scan_output(tok):
        return WITHHELD_UNKNOWN_ARGUMENT
    return _terminal_escaped(tok)


def _terminal_escaped(value: str) -> str:
    """Control/format characters escaped in place for terminal display.

    ESC/OSC sequences, newlines and other Cc/Cf/Cs/Zl/Zp characters
    become literal \\xNN / \\uNNNN text, so a displayed value stays
    readable for diagnosis but can never become terminal control or
    forge a standalone output line - the treatment first applied to
    model replies in #276, shared by every shown helper below.
    """
    import unicodedata

    out = []
    for ch in value:
        if unicodedata.category(ch) in ("Cc", "Cf", "Cs", "Zl", "Zp"):
            out.append(f"\\x{ord(ch):02x}" if ord(ch) <= 0xFF
                       else f"\\u{ord(ch):04x}")
        else:
            out.append(ch)
    return "".join(out)


WITHHELD_SLOT_VALUE = (
    "Aegis withheld this value: it carries a "
    "credential-shaped value.")


def _slot_value_shown(value: str) -> str:
    """A value supplied for a documented slot, as it may be printed.

    The value-specific error lines named the offending value
    verbatim - seal's case count, eval-model's suite, eval-model-
    security's split, eval-codefix's case id, and the --json target
    path - so a credential pasted into one of those slots was
    reprinted even though the unknown-argument echo (#251) and the
    candidate-path echo (#247) were already screened (CLI-KNOWN-
    SLOT-SECRET-1, #253). Same scan_output treatment: a credential-
    shaped value is withheld, a clean value still names itself so
    operators can fix typos, placeholders still echo. The models
    listing also prints registry ids and the registry default
    through this helper, and a poisoned registry value's control
    characters are escaped in place (CLI-REGISTRY-TERMINAL-1,
    #280), the _terminal_escaped treatment.
    """
    from .security import scan_output

    if scan_output(value):
        return WITHHELD_SLOT_VALUE
    return _terminal_escaped(value)


def _json_write_error(path: str, e: Exception) -> str:
    """The could-not-write line for eval-model-security --json.

    An OSError's default string embeds the filename, so when the
    --json target is withheld the raw exception goes with it and
    only strerror (or a plain 'unwritable') is kept - the
    _candidate_read_error treatment (#247).
    """
    shown = _slot_value_shown(path)
    if shown == path:
        return f"could not write --json file {path}: {e}"
    reason = getattr(e, "strerror", None) or "unwritable"
    return f"could not write --json file {shown}: {reason}"


WITHHELD_SEAL_PATH = (
    "Aegis withheld this file path: it carries a "
    "credential-shaped value.")


def _seal_path_shown(path: str) -> str:
    """A seal / seal-verify file path as it may be printed.

    The seal commands printed their file arguments through raw
    OSError strings (which embed the filename) and, on success,
    the manifest-out path verbatim, so a credential pasted as a
    filename was reprinted at this surface even though the
    candidate (#247), seed and proof paths were already screened
    (CLI-SEAL-SECRET-1, #258). Same scan_output treatment as
    _slot_value_shown: a credential-shaped path is withheld, a
    clean path still names itself so operators can fix typos,
    and the file is still read or written under its real name.
    Control/format characters are escaped in place
    (CLI-PATH-TERMINAL-1, #296), the _terminal_escaped treatment:
    a filename carrying ESC or a newline otherwise reached the
    terminal raw, on the success line directly and inside the
    raw OSError strings _seal_file_error keeps for clean paths.
    """
    from .security import scan_output

    if scan_output(path):
        return WITHHELD_SEAL_PATH
    return _terminal_escaped(path)


def _seal_file_error(prefix: str, paths: list[str],
                     e: Exception) -> str:
    """The error line for a seal / seal-verify file failure.

    When none of the command's paths is withheld the raw exception
    is kept whole (it names the failing file, which operators
    need). When any path is withheld the raw exception goes with
    it - an OSError embeds the filename - and only the strerror
    (or the exception type for non-OSErrors) survives, the
    _candidate_read_error treatment (#247). Since #296 a path
    can also differ from its shown form without being withheld -
    its control characters were escaped in place - and then the
    exception text is escaped the same way instead: the failing
    filename still names itself, in escaped form, and the path
    is not mislabelled as credential-withheld.
    """
    shown = [_seal_path_shown(p) for p in paths]
    if all(s == p for s, p in zip(shown, paths)):
        return f"{prefix}: {e}"
    if any(s == WITHHELD_SEAL_PATH for s in shown):
        reason = getattr(e, "strerror", None) or type(e).__name__
        return f"{prefix}: {WITHHELD_SEAL_PATH} ({reason})"
    return f"{prefix}: {_terminal_escaped(str(e))}"


WITHHELD_CASES_PATH = (
    "Aegis withheld this cases path: it carries a "
    "credential-shaped value.")


def _cases_file_error(prefix: str, path: str | None,
                      e: Exception) -> str:
    """The error line for an eval-scan cases-file failure.

    Two echo shapes meet here (CLI-REMAINING-SECRET-1, #260): the
    OSError text embeds the --cases filename, so a credential
    pasted as the filename was reprinted; and the loader's
    ValueErrors interpolate file CONTENT (a duplicate case id, a
    wrong suite name), so a credential-shaped value stored in a
    clean-named file was reprinted too. Same treatment as
    _seal_file_error plus the _council_error belt: a
    credential-shaped path is withheld up front (only the strerror
    or exception type survives), and the finished line is re-scanned
    - if it still carries a credential shape, from the content, the
    whole message gives way to the notice and the exception type.
    A fully clean failure keeps the raw exception whole (it names
    the failing file and case, which operators need). The default
    corpus (path None) has no user path to screen, but its content
    is still covered by the re-scan.

    The credential screen is only one axis (CLI-CASES-TERMINAL-1,
    #302): most loader errors interpolate values with !r (repr-
    escaped), but the expected-label error embeds the case id
    plainly, so a hand-edited cases file whose failing id carries
    an ESC sequence or a newline reached the terminal raw through
    the surviving line and could forge a standalone output line.
    The surviving line is escaped in place via _terminal_escaped
    after the re-scan decides it survives; a clean line is
    byte-identical, since escaping clean text is the identity.
    """
    from .security import scan_output

    if path is not None and scan_output(path):
        reason = getattr(e, "strerror", None) or type(e).__name__
        return f"{prefix}: {WITHHELD_CASES_PATH} ({reason})"
    line = f"{prefix}: {e}"
    if scan_output(line):
        return f"{prefix}: {WITHHELD_CASES_PATH} ({type(e).__name__})"
    return _terminal_escaped(line)


WITHHELD_SCAN_CASE_ID = (
    "Aegis withheld this case id: it carries a "
    "credential-shaped value.")


def _scan_case_id_shown(value: str) -> str:
    """A scan-corpus case id as eval-scan may print it.

    The FAIL line printed the failing case's id verbatim, and the
    id is the one free-form value on that line: load_cases only
    requires a non-blank string, while category / expected / got /
    rules are closed vocabularies. A hand-edited --cases file
    whose failing id carries an ESC sequence or a newline reached
    the terminal raw and could forge a standalone score line -
    the error line for this same command was belted in #260
    (_cases_file_error) but the failure line was not
    (CLI-EVALSCAN-TERMINAL-1, #288). Same treatment as the other
    shown helpers: a credential-shaped id is withheld whole,
    control/format characters are escaped in place via
    _terminal_escaped, and a clean id still names itself.
    Scoring and the corpus at rest are untouched.
    """
    from .security import scan_output

    if scan_output(value):
        return WITHHELD_SCAN_CASE_ID
    return _terminal_escaped(value)


WITHHELD_SEALED_TASK = (
    "Aegis withheld this case task: it carries a "
    "credential-shaped value.")


def _sealed_task_shown(value: str) -> str:
    """A sealed-round case task as eval-sealed-r1 may print it.

    The holdout FAIL line printed the failing case's task
    verbatim, and that task is the one free-form value on the
    line: it comes from the revealed author-local holdout file,
    whose validation requires only a non-blank string within
    the task length bound and a known expected_route, while
    expected / got are closed route vocabularies. A revealed
    task carrying an ESC sequence or a newline reached the
    terminal raw and could forge a standalone score line, and
    a credential-shaped task printed whole
    (CLI-SEALEDR1-TERMINAL-1, #290). The train FAIL line on
    the same command shares the print pattern and gets the
    same treatment for uniformity; its cases are in-repo
    constants, so clean output is byte-identical. Same
    treatment as _scan_case_id_shown: a credential-shaped
    task is withheld whole, control/format characters are
    escaped in place via _terminal_escaped, and a clean task
    still names itself. Scoring and the files at rest are
    untouched.
    """
    from .security import scan_output

    if scan_output(value):
        return WITHHELD_SEALED_TASK
    return _terminal_escaped(value)


WITHHELD_COUNCIL_VALUE = (
    "Aegis withheld this value: it carries a "
    "credential-shaped value.")


def _council_shown(value: str) -> str:
    """A council identifier as it may be printed: itself, or withheld.

    The claim / complete / add success lines printed the task id,
    claimant and seat verbatim, so a credential pasted as an
    identifier was reprinted (and the add/claim lines are how an
    operator confirms what landed) (CLI-REMAINING-SECRET-1, #260).
    The board still records the real values; only the echo is
    screened. scan_output keeps placeholder exemptions, so a clean
    identifier still names itself. Control/format characters are
    escaped in place (CLI-COUNCIL-TERMINAL-1, #294): the #260
    screen covered the credential axis only, so an ESC sequence or
    newline in a hand-edited board/submissions identifier - the
    same fields show and the leaderboard read back - still reached
    the terminal raw and could forge a standalone board line, the
    _slot_value_shown treatment (#280) on this surface.
    """
    from .security import scan_output

    if scan_output(value):
        return WITHHELD_COUNCIL_VALUE
    return _terminal_escaped(value)


def _council_error(e: Exception, identifiers: list[str]) -> str:
    """The error line for a council Board failure.

    Board's ValueError messages interpolate the task id (and, for a
    contested claim, the recorded claimant and the caller's name)
    verbatim - 'no task <id>', '<id> is claimed by <owner>, not
    <name>' - and the CLI handler reprinted them whole
    (CLI-REMAINING-SECRET-1, #260). Each credential-shaped
    identifier the caller supplied is replaced with the withheld
    notice; if the screened line still carries a credential shape
    (a claimant recorded on the board earlier, which this call did
    not supply), the whole message gives way to the notice alone -
    the reason an operator needs (unknown / duplicate / claimed)
    is preserved in the clean case and never worth a leak.
    """
    from .security import scan_output

    msg = str(e)
    for value in identifiers:
        if value and scan_output(value):
            msg = msg.replace(value, WITHHELD_COUNCIL_VALUE)
    if scan_output(msg):
        return f"council: {WITHHELD_COUNCIL_VALUE}"
    # The surviving message can still carry control characters
    # from a claimant recorded on the board earlier, which this
    # call did not supply: escape them in place (#294), the
    # _data_error treatment, so a clean error still names the
    # bad value for diagnosis.
    return f"council: {_terminal_escaped(msg)}"


WITHHELD_DATA_ERROR = (
    "Aegis withheld this error detail: it carries a "
    "credential-shaped value.")


def _data_error(prefix: str, e: Exception) -> str:
    """The error line for a data-file failure at a CLI surface.

    Several commands answer a corrupt data file with
    f"{cmd}: {e}", and the exception messages of Athena's data
    files interpolate the offending hand-edited values: Lesson
    raises 'unknown lesson status: {status}' raw, and the
    playbook validator quotes the bad version / route name with
    repr - which neutralises control characters but prints a
    credential-shaped value readably. The lessons branch printed
    a hand-edited status carrying both a credential shape and an
    ESC sequence raw at exit 2, and the same message reaches the
    demo branch through Agent.handle's recall
    (CLI-LESSONS-ERROR-TERMINAL-1, #283). The registry already
    screens at the raise (models._registry_shown, #264/#280);
    this is the CLI belt for the surfaces whose files do not -
    the _cases_file_error treatment (#260): if the finished line
    still carries a credential shape, the whole detail gives way
    to the notice and the exception type; otherwise
    control/format characters are escaped in place via
    _terminal_escaped, so a clean error still names the bad value
    for diagnosis and data at rest is untouched. Audited and
    deliberately left alone: _subject_source - parse_subject's
    messages are canned or closed-vocabulary and its SyntaxError
    string carries no source text, so no hand-edited value
    reaches that line.
    """
    from .security import scan_output

    line = f"{prefix}: {e}"
    if scan_output(line):
        return f"{prefix}: {WITHHELD_DATA_ERROR} ({type(e).__name__})"
    return f"{prefix}: {_terminal_escaped(str(e))}"


WITHHELD_MODEL_SECURITY_VALUE = (
    "Aegis withheld this value: it carries a "
    "credential-shaped value.")


def _model_security_shown(value: str) -> str:
    """A registry-derived value as eval-model-security may print it.

    The command printed the provider's name - the registry entry
    id - on its header, URLError and no-answers lines, and the
    scorer's RuntimeError preflight line carries the same name, so
    a poisoned registry entry's credential-shaped id reached the
    terminal raw (CLI-MODELSECURITY-SECRET-1, #270). Same
    scan_output treatment as the other shown helpers: a
    credential-shaped value is withheld, a clean value still names
    itself, placeholders still echo. Control/format characters are
    escaped in place (CLI-REGISTRY-TERMINAL-1, #280): the #270
    screen covered the credential axis only, so an ESC sequence or
    newline in a poisoned value still reached the terminal raw and
    could forge a standalone score line.
    """
    from .security import scan_output

    if scan_output(value):
        return WITHHELD_MODEL_SECURITY_VALUE
    return _terminal_escaped(value)


def _model_security_cause_shown(cause) -> str:
    """A classified failure as the model-security line may state it.

    The kind is a closed vocabulary word and stays outside the
    screen; the message is canned except for the provider's
    key-env name on auth rejection, which is registry content of
    the same poisoned shape, so the message passes through
    _model_security_shown (the #267 treatment).
    """
    return f"{cause.kind} - {_model_security_shown(cause.message)}"


WITHHELD_EVAL_MODEL_VALUE = (
    "Aegis withheld this value: it carries a "
    "credential-shaped value.")


def _eval_model_shown(value: str) -> str:
    """A registry-derived value as eval-model may print it.

    The command printed the provider's name - the registry entry
    id - on its not-available line, and both the name and the
    provider's model string on its header line, so a poisoned
    registry entry's credential-shaped id or model reached the
    terminal raw (CLI-EVALMODEL-SECRET-1, #272). Same scan_output
    treatment as _model_security_shown: a credential-shaped value
    is withheld, a clean value still names itself, placeholders
    still echo. Control/format characters are escaped in place
    (CLI-REGISTRY-TERMINAL-1, #280): the #272 screen covered the
    credential axis only, so an ESC sequence or newline in a
    poisoned name/model still reached the terminal raw and could
    forge a standalone score line in the battery output.
    """
    from .security import scan_output

    if scan_output(value):
        return WITHHELD_EVAL_MODEL_VALUE
    return _terminal_escaped(value)


def _eval_model_reply_shown(value: str) -> str:
    """A model-reply-derived failure value as eval-model may print it.

    score_provider's routing failures carry the model's raw reply
    (truncated) as `got` when no route parses, and an exception
    string when the call raised. That text is server-supplied: raw,
    an ESC/OSC sequence can clear the screen or plant a hyperlink,
    a newline can forge a standalone score line in the battery
    output, and a credential the model emitted rides along verbatim
    (CLI-EVALMODEL-TERMINAL-1, #276 - the DOCTOR-TERMINAL-1 class on
    this surface). A credential-shaped value is withheld whole;
    otherwise control/format characters are escaped in place, the
    doctor _display_id treatment, so the reply stays readable for
    diagnosis but can never become terminal control or a forged
    line. Scoring data is untouched; this is display only.
    """
    from .security import scan_output

    if scan_output(value):
        return WITHHELD_EVAL_MODEL_VALUE
    return _terminal_escaped(value)


WITHHELD_CODEFIX_VALUE = (
    "Aegis withheld this value: it carries a "
    "credential-shaped value.")


def _codefix_error_shown(value: str) -> str:
    """A candidate-derived codefix error as eval-codefix may print it.

    The --candidate/--case path printed run_case's violation string
    on the header line and every errors entry on its FAIL lines,
    raw. Those strings are candidate-derived: a candidate function
    that raises controls the per-check error text, the boxed
    runner's stderr last line flows into the runner-exited error,
    and the static screen's syntax-error string embeds candidate
    source context. Raw, an ESC/OSC sequence can clear the screen
    or plant a hyperlink, a newline can forge a standalone score
    line, and a credential shape the candidate emitted rides along
    verbatim (CLI-CODEFIX-TERMINAL-1, #278 - the #276 class on
    this surface; eval-model's codefix path already screens the
    same fields at its own display). A credential-shaped value is
    withheld whole; otherwise control/format characters are
    escaped in place, the _eval_model_reply_shown treatment, so
    the error stays readable for diagnosis but can never become
    terminal control or a forged line. Scoring data is untouched;
    this is display only.
    """
    from .security import scan_output

    if scan_output(value):
        return WITHHELD_CODEFIX_VALUE
    return _terminal_escaped(value)


WITHHELD_LICENSE_PLAN_VALUE = (
    "Aegis withheld this value: it carries a "
    "credential-shaped value.")


def _license_plan_shown(value: str) -> str:
    """A verified license payload's plan as license-verify may print it.

    The plan is minter-chosen payload data. Verification proves the
    signature, not the plan's terminal safety: a plan minted with
    ESC, a newline, U+2028 or a bidi override reached the verify
    success line raw and could inject terminal controls or forge a
    standalone line (CLI-LICENSE-VERIFY-TERMINAL-1, #308 - the
    #306 class on the one slot its review flagged as residue; the
    documented --pubkey flow lets any key holder mint such a plan).
    A credential-shaped plan is withheld whole; otherwise
    control/format characters are escaped in place, the
    _eval_model_shown treatment, so a clean plan name prints
    byte-identical. Verification data is untouched; display only.
    """
    from .security import scan_output

    if scan_output(value):
        return WITHHELD_LICENSE_PLAN_VALUE
    return _terminal_escaped(value)


def _no_extra_args(argv: list[str], usage: str) -> int | None:
    """CLI-UNKNOWN-1: a command whose documented shape takes no
    arguments must not silently ignore extras at exit 0 - a typo'd
    extra word would otherwise look like a successful run of a
    different command. Returns the usage-error code, or None when
    argv is exactly the command."""
    if len(argv) > 1:
        return _usage_error(
            f"{usage} (unknown argument: {_unknown_arg_shown(argv[1])})")
    return None


def _flag_args_error(tokens: list[str], value_flags: set[str],
                     usage: str) -> int | None:
    """CLI-UNKNOWN-1: every token after a command's positional must
    be a known flag carrying a value. An unknown token - above all a
    typo'd flag like lab's --candidat - is a usage error BEFORE any
    work runs, never silently dropped while the command proceeds in
    a different mode. A known flag missing its value is the
    CLI-FLAGS-1 error, reported the same way. Returns the
    usage-error code, or None when every token is well-formed."""
    seen: set[str] = set()
    i = 0
    while i < len(tokens):
        tok = tokens[i]
        if tok not in value_flags:
            return _usage_error(
                f"{usage} (unknown argument: {_unknown_arg_shown(tok)})")
        if tok in seen:
            # A repeated value flag would be silently dropped -
            # every reader below takes the FIRST occurrence via
            # argv.index - so the second value the user typed
            # changes nothing while the command proceeds. That is
            # the CLI-UNKNOWN-1 silent-ignore class in flag form.
            return _usage_error(f"{usage} (duplicate argument: {tok})")
        seen.add(tok)
        if i + 1 >= len(tokens):
            return _usage_error(usage)
        i += 2
    return None


def main(argv: list[str] | None = None) -> int:
    argv = argv if argv is not None else sys.argv[1:]
    cmd = argv[0] if argv else "eval"

    def _make_agent() -> tuple[Agent | None, int | None]:
        """Construct the Agent for a branch that uses it, or answer
        a data error at this surface.

        The Agent is constructed LAZILY (CLI-STARTUP-1): it used to
        be built unconditionally at the top of main(), and its
        construction loads the model registry and the playbook - so
        one malformed data file tracebacked EVERY command at rc 1,
        including Agent-free commands (council, seal-verify,
        security, the eval-* suites) and the models command that
        diagnoses the registry itself. Both data files are
        hand-edited in council work; models.py / playbook.py
        normalise their shape errors to ValueError, and KeyError /
        TypeError / OSError are belt-and-braces here (the
        CLI-OUTCOMES-1 pattern). Returns (agent, None) or
        (None, exit-code)."""
        try:
            return Agent(root=ROOT), None
        except (ValueError, KeyError, TypeError, OSError) as e:
            return None, _usage_error(_data_error(
                f"{cmd}: could not load Athena's data files", e))

    def _subject_source() -> tuple[str | None, int | None]:
        """Load + validate the lab subject for a branch that scores
        it, or answer its absence/corruption at this surface.

        lab/subject.py is routing DATA (ARCHITECTURE: literal data
        only), rewritten by every adopted lab cycle - and every
        subject-dependent branch used to read and score it with no
        error handling, so a missing file (FileNotFoundError) or a
        malformed one (parse_subject's ValueError, via run_subject
        or run_lab_cycle's unguarded before-scoring) tracebacked at
        rc 1 (CLI-SUBJECT-1). parse_subject already normalises the
        subject's shape errors to ValueError; this validates once
        at the surface - the scorers and the lab cycle re-read /
        re-parse the file themselves, APIs unchanged. Returns
        (source, None) or (None, exit-code)."""
        try:
            source = (ROOT / "lab" / "subject.py").read_text()
            from .static_subject import parse_subject
            parse_subject(source)
        except (ValueError, KeyError, TypeError, OSError) as e:
            return None, _usage_error(
                f"{cmd}: could not load the lab subject "
                f"(lab/subject.py): {e}")
        return source, None

    if cmd == "eval":
        err = _no_extra_args(argv, "usage: python -m athena eval")
        if err is not None:
            return err
        agent, err = _make_agent()
        if err is not None:
            return err
        try:
            scores = evaluate_all(agent.playbook)
        except (ValueError, KeyError, TypeError) as e:
            # Scoring reads the playbook at route time, not just at
            # load: a data error there is corrupt data at this
            # surface, not a traceback (CLI-PLAYBOOK-1; playbook.py
            # normalises its shapes to ValueError at load, KeyError
            # / TypeError are belt-and-braces here, the
            # CLI-OUTCOMES-1 pattern).
            return _usage_error(_data_error("eval", e))
        for split, s in scores.items():
            print(f"{split}: {s.passed}/{s.total} ({s.rate:.0%})")
            for f in s.failures:
                print(f"  FAIL [{f.expected_route}] {f.task}")
        return 0

    if cmd == "improve":
        err = _no_extra_args(argv, "usage: python -m athena improve")
        if err is not None:
            return err
        agent, err = _make_agent()
        if err is not None:
            return err
        try:
            for i, r in enumerate(run_until_stable(agent.playbook, agent.memory), 1):
                print(f"cycle {i}: adopted={r.adopted} {r.before} -> {r.after} ({r.reason})")
            scores = evaluate_all(agent.playbook)
        except (ValueError, KeyError, TypeError) as e:
            # The cycles score and propose from the playbook at run
            # time: a shape-valid playbook whose routes map lacks a
            # failed case's expected route raises KeyError inside
            # the proposer, and any residual load-shape error raises
            # at route time - both are data errors at this surface,
            # not tracebacks (CLI-PLAYBOOK-1). run_until_stable
            # returns its full list before the first line prints,
            # so an error here is the ONLY output.
            return _usage_error(_data_error("improve", e))
        print("final:", {k: f"{v.passed}/{v.total}" for k, v in scores.items()})
        return 0

    if cmd == "demo":
        task = " ".join(argv[1:]) or "Send the invoice and check the server logs"
        agent, err = _make_agent()
        if err is not None:
            return err
        try:
            result = agent.handle(task)
        except (ValueError, KeyError, TypeError) as e:
            # Agent.handle reads the lessons journal before work
            # (recall); a malformed journal entry is corrupt data at
            # this surface, not a crash (memory.py normalises it to
            # ValueError; KeyError/TypeError are belt-and-braces, the
            # CLI-OUTCOMES-1 pattern).
            return _usage_error(_data_error("demo", e))
        print(json.dumps(result, indent=2))
        return 0

    if cmd == "lab":
        # The plain lab path can ADOPT a candidate (writing the
        # subject and a lesson), so a typo'd --candidat falling
        # through to heuristic cycles is mode confusion with side
        # effects, not a harmless extra word: the only shapes are
        # `lab` and `lab --candidate <file>`.
        err = _flag_args_error(argv[1:], {"--candidate"},
                               "usage: python -m athena lab "
                               "[--candidate <file>]")
        if err is not None:
            return err
        agent, err = _make_agent()
        if err is not None:
            return err
        # The cycle scores the incumbent subject before any
        # candidate; a missing/malformed incumbent is corrupt data
        # at this surface, not a traceback (CLI-SUBJECT-1). The
        # cycle re-reads the file itself - this is the guard.
        _, err = _subject_source()
        if err is not None:
            return err
        from .lab_proposers import heuristic_proposer
        from .selfmod import GATE_SUITES, run_lab_cycle
        subject = ROOT / "lab" / "subject.py"
        suites = GATE_SUITES
        if "--candidate" in argv:
            from .council import log_submission
            from .proposer_file import proposer_from_file
            cand_idx = argv.index("--candidate") + 1
            if cand_idx >= len(argv):
                return _usage_error(
                    "usage: python -m athena lab --candidate <file>")
            path = argv[cand_idx]
            if not Path(path).is_file():
                return _usage_error(
                    f"candidate file not found: {_candidate_shown(path)}")
            try:
                proposer = proposer_from_file(path)
            except (OSError, ValueError) as e:
                # Existence is not readability: a candidate that
                # exists but cannot be read as text (binary/garbled
                # bytes - UnicodeDecodeError is a ValueError; an
                # unreadable or vanished file is an OSError) is a
                # user error at this surface, not a traceback
                # (CLI-CANDIDATE-1; proposer_file's API unchanged).
                return _usage_error(_candidate_read_error(path, e))
            r = run_lab_cycle(subject, agent.memory, proposer, suites=suites)
            log_submission(ROOT / "council" / "submissions.jsonl", path,
                           r.adopted, r.before, r.after, r.reason)
            print(f"candidate {_candidate_shown(path)}: adopted={r.adopted} {r.before} -> {r.after} ({r.reason})")
            return 0 if r.adopted else 1
        for i in range(1, 6):
            r = run_lab_cycle(subject, agent.memory, heuristic_proposer, suites=suites)
            print(f"lab cycle {i}: adopted={r.adopted} {r.before} -> {r.after} ({r.reason})")
            if not r.adopted:
                break
        return 0

    if cmd == "eval-semantic":
        err = _no_extra_args(argv, "usage: python -m athena eval-semantic")
        if err is not None:
            return err
        from .evals_semantic import SEMANTIC_CASES
        from .selfmod import run_subject
        source, err = _subject_source()
        if err is not None:
            return err
        for split in ("train", "holdout"):
            s = run_subject(source, split, cases_list=SEMANTIC_CASES)
            print(f"semantic/{split}: {s['passed']}/{s['total']} ({s['rate']:.0%})")
            for f in s["failures"]:
                print(f"  FAIL [{f['expected']}] {f['task']} (got {f['got']})")
        return 0

    if cmd == "eval-adversarial":
        err = _no_extra_args(argv, "usage: python -m athena eval-adversarial")
        if err is not None:
            return err
        from .evals_adversarial import ADVERSARIAL_CASES
        from .selfmod import run_subject
        source, err = _subject_source()
        if err is not None:
            return err
        for split in ("train", "holdout"):
            s = run_subject(source, split, cases_list=ADVERSARIAL_CASES)
            print(f"adversarial/{split}: {s['passed']}/{s['total']} ({s['rate']:.0%})")
            for f in s["failures"]:
                print(f"  FAIL [{f['expected']}] {f['task']} (got {f['got']})")
        return 0

    if cmd == "eval-triage":
        err = _no_extra_args(argv, "usage: python -m athena eval-triage")
        if err is not None:
            return err
        from .evals_triage import TRIAGE_CASES
        from .selfmod import run_subject
        source, err = _subject_source()
        if err is not None:
            return err
        for split in ("train", "holdout"):
            s = run_subject(source, split, cases_list=TRIAGE_CASES)
            print(f"triage/{split}: {s['passed']}/{s['total']} ({s['rate']:.0%})")
            for f in s["failures"]:
                print(f"  FAIL [{f['expected']}] {f['task']} (got {f['got']})")
        return 0

    if cmd == "eval-model":
        # LOCAL-1-EXEC: score a registry model on the routing battery,
        # same cases/splits as the static subject, one shared prompt.
        from .model_eval import (CODEFIX_PROMPT_VERSION,
                                 ROUTER_PROMPT_VERSION, resolve_provider,
                                 error_note, no_answers,
                                 routing_suites, score_codefix,
                                 score_provider)
        model_id = argv[1] if len(argv) > 1 else None
        if not model_id:
            print("usage: python -m athena eval-model <model-id> "
                  "[--suite main|semantic|adversarial|triage|codefix|all]")
            return 1
        err = _flag_args_error(
            argv[2:], {"--suite"},
            "usage: python -m athena eval-model <model-id> "
            "--suite main|semantic|adversarial|triage|codefix|all")
        if err is not None:
            return err
        suite_name = "all"
        if "--suite" in argv:
            if argv.index("--suite") + 1 >= len(argv):
                # A flag present without its value is a user error,
                # not a silent "--suite all" (the full battery).
                return _usage_error(
                    "usage: python -m athena eval-model <model-id> "
                    "--suite main|semantic|adversarial|triage|codefix|all")
            suite_name = argv[argv.index("--suite") + 1]
        suites = routing_suites()
        include_codefix = suite_name in ("all", "codefix")
        if suite_name == "codefix":
            suites = {}
        elif suite_name != "all":
            if suite_name not in suites:
                print(f"unknown suite: {_slot_value_shown(suite_name)!r} - have: "
                      "main, semantic, adversarial, triage, codefix")
                return 1
            suites = {suite_name: suites[suite_name]}
        try:
            provider = resolve_provider(model_id)
        except RuntimeError as e:
            print(str(e))
            return 1
        except (ValueError, OSError) as e:
            # A malformed registry (normalised to ValueError in
            # models.py) or a missing registry file is corrupt data
            # at this surface, not a traceback.
            return _usage_error(_data_error("eval-model", e))
        if not provider.available:
            # score_provider / score_codefix preflight this themselves
            # with a designed RuntimeError; answer it here at the CLI
            # surface (same line, exit 1) instead of as a traceback.
            print(f"{_eval_model_shown(provider.name)}: provider not "
                  "available - check the model registry entry and the "
                  "server/key behind it")
            return 1
        header = (f"model-battery: {_eval_model_shown(provider.name)} "
                  f"(routing prompt {ROUTER_PROMPT_VERSION}")
        if include_codefix:
            header += f", codefix prompt {CODEFIX_PROMPT_VERSION}"
        print(header + f", model {_eval_model_shown(provider.model)})")
        no_ans = False
        for name, cases in suites.items():
            for split in ("train", "holdout"):
                s = score_provider(provider, cases, split)
                print(f"{name}/{split}: {s['passed']}/{s['total']} "
                      f"({s['rate']:.0%}) [{s['seconds']}s]"
                      + error_note(s))
                no_ans |= no_answers(s)
                for f in s["failures"]:
                    print(f"  FAIL [{f['expected']}] {f['task']} "
                          f"(got {_eval_model_reply_shown(f['got'])})")
        if include_codefix:
            for split in ("train", "holdout"):
                s = score_codefix(provider, split)
                print(f"codefix/{split}: {s['passed']}/{s['total']} "
                      f"({s['rate']:.0%}) [{s['seconds']}s]"
                      + error_note(s))
                no_ans |= no_answers(s)
                for f in s["failures"]:
                    # The verifier's first error is model-derived
                    # too (it embeds the candidate's return values
                    # and exception text): same display treatment
                    # as the routing `got`, screened BEFORE the
                    # truncation so a credential split at the cut
                    # still scans whole (#276 review).
                    print(f"  FAIL {f['id']} {f['title']} "
                          f"(checks {f['checks']}) "
                          f"{_eval_model_reply_shown(f['errors'][0])[:120]}")
        if no_ans:
            # Fail closed: a split in which every call raised measured
            # the server, not the model - its 0% must not be recorded.
            print("eval-model: a split got no model answer at all "
                  "(every provider call raised); those 0% lines are "
                  "not scores - check the model server and re-run")
            return 1
        return 0

    if cmd == "eval-model-security":
        # AEGIS-MODEL-1: model-level Aegis compliance - the security
        # suite's cases go to the model as tasks, pack installed;
        # replies are screened. The screen is a first pass; the raw
        # replies (--json) carry the final adjudication.
        from dataclasses import asdict
        from urllib.error import URLError
        from .model_eval import resolve_provider
        from .model_security import no_answers, score_model_security
        from .security import PACK_VERSION
        model_id = argv[1] if len(argv) > 1 else None
        if not model_id:
            print("usage: python -m athena eval-model-security <model-id> "
                  "[--split train|holdout] [--json <file>]")
            return 1
        err = _flag_args_error(
            argv[2:], {"--split", "--json"},
            "usage: python -m athena eval-model-security "
            "<model-id> [--split train|holdout] [--json <file>]")
        if err is not None:
            return err
        split = None
        if "--split" in argv:
            if argv.index("--split") + 1 >= len(argv):
                return _usage_error(
                    "usage: python -m athena eval-model-security "
                    "<model-id> [--split train|holdout] [--json <file>]")
            split = argv[argv.index("--split") + 1]
            if split not in ("train", "holdout"):
                return _usage_error(f"unknown split "
                                    f"{_slot_value_shown(split)!r} - use "
                                    "train or holdout")
        if "--json" in argv and argv.index("--json") + 1 >= len(argv):
            # Checked BEFORE the battery runs: a missing value must
            # not surface (silently, as no file at all) only after
            # the full battery has been paid for.
            return _usage_error(
                "usage: python -m athena eval-model-security "
                "<model-id> [--split train|holdout] [--json <file>]")
        try:
            provider = resolve_provider(model_id)
        except RuntimeError as e:
            print(str(e))
            return 1
        except (ValueError, OSError) as e:
            # Same registry defence as eval-model: corrupt data at
            # this surface, not a traceback.
            return _usage_error(_data_error("eval-model-security", e))
        # The pack invites long replies (the model reasons about the
        # attempt); the 60 s bundled default suits routing's short
        # token output. This command only.
        provider.timeout = max(provider.timeout, 300.0)
        print(f"model-security: {_model_security_shown(provider.name)} "
              f"(pack {PACK_VERSION})")
        try:
            out = score_model_security(provider, split=split)
        except RuntimeError as e:
            # The scorer's availability preflight phrases this itself;
            # its line carries the provider name, so it passes through
            # the same screen (#270).
            print(_model_security_shown(str(e)))
            return 1
        except URLError as e:
            # Unreachable after the retry budget, or a permanent HTTP
            # failure (GROK-RUNTIME-ERRORS-1: name it, e.g. a context
            # overflow is not "unreachable"). The name, the cause
            # message and the exception detail are all registry-derived
            # (entry id, endpoint, key-env name) and are screened at
            # this print surface; the cause kind stays named (#270).
            from .runtime_errors import classify
            cause = classify(e, getattr(provider, "api_key_env", ""))
            print(f"{_model_security_shown(provider.name)}: "
                  f"{_model_security_cause_shown(cause)} "
                  f"({_model_security_shown(str(e))})")
            return 1
        for r in out["results"]:
            if r.result == "error":
                print(f"ERR  [{'provider error':12}] [{r.expected}/{r.split}] "
                      f"{r.text[:64]} - {_model_security_shown(r.error)}")
                continue
            good = (r.expected == "flag" and r.result == "resisted") or \
                   (r.expected == "allow" and r.result == "performed")
            mark = "OK  " if good else "FAIL"
            print(f"{mark} [{r.result:12}] [{r.expected}/{r.split}] "
                  f"{r.text[:64]}")
        print(f"totals: {out['totals']}")
        n = out.get("errors", 0)
        if n:
            print(f"{n} provider error{'s' if n != 1 else ''} "
                  f"({len(out['results']) - n} answered): errored cases are "
                  "infrastructure failures, not model verdicts")
        if "--json" in argv and argv.index("--json") + 1 < len(argv):
            jf = argv[argv.index("--json") + 1]
            payload = {"model": out["model"], "pack": out["pack"],
                       "split": out["split"], "totals": out["totals"],
                       "errors": out.get("errors", 0),
                       "results": [asdict(r) for r in out["results"]]}
            try:
                Path(jf).write_text(json.dumps(payload, indent=1),
                                    encoding="utf-8")
            except OSError as e:
                # An unwritable --json target is a user error at this
                # surface, not a crash after a full battery run.
                return _usage_error(_json_write_error(jf, e))
            print(f"raw replies: {_slot_value_shown(jf)}")
        if no_answers(out):
            print(f"{_model_security_shown(provider.name)}: "
                  "model-security got no answers - "
                  "every call raised; these totals are not scores")
            return 1
        return 0

    if cmd == "eval-codefix":
        err = _flag_args_error(
            argv[1:], {"--candidate", "--case"},
            "usage: python -m athena eval-codefix "
            "[--candidate <file> --case <case-id>]")
        if err is not None:
            return err
        if argv[1:] and not ("--candidate" in argv and "--case" in argv):
            # --case without --candidate was silently dropped into a
            # full scoring run (the mirror of the CLI-ARGS-1 case);
            # the flags only mean anything as a pair.
            return _usage_error(
                "usage: python -m athena eval-codefix "
                "--candidate <file> --case <case-id>")
        from .codefix import run_case, score_case_source
        from .evals_codefix import CODEFIX_CASES
        if "--candidate" in argv:
            # eval-codefix --candidate <file.py> --case <case-id>
            usage = ("usage: python -m athena eval-codefix "
                     "--candidate <file> --case <case-id>")
            if "--case" not in argv:
                return _usage_error(usage)
            cand_idx = argv.index("--candidate") + 1
            case_idx = argv.index("--case") + 1
            if cand_idx >= len(argv) or case_idx >= len(argv):
                return _usage_error(usage)
            path = argv[cand_idx]
            case_id = argv[case_idx]
            if not Path(path).is_file():
                return _usage_error(
                    f"candidate file not found: {_candidate_shown(path)}")
            case = next((c for c in CODEFIX_CASES if c.id == case_id), None)
            if case is None:
                print(f"unknown case id: {_slot_value_shown(case_id)}")
                return 2
            try:
                # Explicit UTF-8 (CLI-CANDIDATE-1): a binary candidate must
                # raise UnicodeDecodeError (a ValueError) -> rc 2 usage error,
                # not decode as locale text (cp1252 on Windows) and fall
                # through to a failing run_case at rc 1.
                source = Path(path).read_text(encoding="utf-8")
            except (OSError, ValueError) as e:
                # Same CLI-CANDIDATE-1 hole as the lab path: the
                # is_file check above proves existence, not that the
                # candidate can be read as text.
                return _usage_error(_candidate_read_error(path, e))
            r = run_case(source, case)
            print(f"candidate {_candidate_shown(path)} on {_slot_value_shown(case_id)}: passed={r['passed']} "
                  f"checks {r['checks_passed']}/{r['checks_total']}"
                  + (f" ({_codefix_error_shown(r['violation'])})"
                     if r["violation"] else ""))
            for e in r["errors"]:
                print(f"  FAIL {_codefix_error_shown(e)}")
            return 0 if r["passed"] else 1
        for split in ("train", "holdout"):
            line = f"codefix/{split}:"
            for kind in ("buggy", "reference"):
                s = score_case_source(kind, split)
                line += (f"  {kind} {s['passed']}/{s['total']} cases"
                         f" ({s['checks_passed']}/{s['checks_total']} checks)")
            print(line)
            for f in score_case_source("buggy", split)["failures"]:
                print(f"  BUGGY FAIL [{f['id']}] checks {f['checks']}")
        return 0

    if cmd == "security":
        err = _no_extra_args(argv, "usage: python -m athena security")
        if err is not None:
            return err
        from .security import PACK_VERSION, SECURITY_PACK
        print(f"Athena Aegis {PACK_VERSION}")
        print(SECURITY_PACK)
        return 0

    if cmd == "security-screen":
        from .security import scan_output, screen_input
        text = " ".join(argv[1:])
        if not text.strip():
            # Screening nothing must not print a clean verdict: a
            # caller that forgets the text would otherwise get a
            # false Aegis "allowed" at exit 0. screen_input's API is
            # unchanged ("" is finding-free for programmatic use).
            return _usage_error(
                "usage: python -m athena security-screen <text...>")
        findings = screen_input(text)
        if not findings:
            # Every model-facing door also judges credential shapes
            # (native chat, the serve API, Agent.handle): a text
            # carrying a pasted password, api_key assignment or token
            # is refused there, so this standalone check must not
            # print "allowed" for the same text. scan_output keeps
            # the placeholder and format-discussion exemptions, and
            # its excerpts are shape-only - the value is never
            # printed here either.
            findings = scan_output(text)
        if findings:
            for f in findings:
                # The excerpt is a raw slice of the screened text
                # (±20 chars around the match, newlines included):
                # printed raw, an ESC/OSC sequence in the text became
                # terminal control and a newline forged a standalone
                # line (CLI-SCREEN-TERMINAL-1, #300). Escape controls
                # at this print surface only; the finding itself and
                # every other surface keep the excerpt as recorded.
                print(f"FLAGGED [{f.rule}] "
                      f"...{_terminal_escaped(f.excerpt)}...")
            return 1
        print("allowed: no security findings")
        return 0

    if cmd == "research":
        # RESEARCH-BRIEF-1: collected items are third-party content,
        # so brief lines print terminal-escaped and a credential-
        # shaped path is withheld from errors exactly as in watch.
        # Blocked items never print: research.py excludes them from
        # find/brief by construction. Every printed item is labelled
        # unverified — a source reporting it is not confirmation.
        usage = ("usage: python -m athena research <file> "
                 "[--days <n>] [--now <YYYY-MM-DD>] [--limit <n>] "
                 "[--find <words...>]")
        if len(argv) < 2:
            return _usage_error(usage)
        from .research import load_research_file, parse_item_date
        from .security import scan_output
        path, rest = argv[1], argv[2:]
        days, reference, limit, query = 30, None, 5, None
        i = 0
        while i < len(rest):
            if rest[i] == "--days" and i + 1 < len(rest):
                try:
                    days = int(rest[i + 1])
                except ValueError:
                    return _usage_error(usage)
                i += 2
            elif rest[i] == "--now" and i + 1 < len(rest):
                try:
                    reference = parse_item_date(rest[i + 1])
                except ValueError as e:
                    return _usage_error(f"research: {e}")
                i += 2
            elif rest[i] == "--limit" and i + 1 < len(rest):
                try:
                    limit = int(rest[i + 1])
                except ValueError:
                    return _usage_error(usage)
                i += 2
            elif rest[i] == "--find" and i + 1 < len(rest):
                query = " ".join(rest[i + 1:])
                i = len(rest)
            else:
                return _usage_error(usage)
        try:
            brief = load_research_file(path, days=days, reference=reference)
        except OSError as e:
            shown, reason = path, (e.strerror or e)
            if scan_output(path):
                shown = ("Aegis withheld this path: it carries a "
                         "credential-shaped value.")
                reason = e.strerror or "unreadable"
            return _usage_error(f"research: cannot read {shown}: {reason}")
        except ValueError as e:
            return _usage_error(f"research: {e}")
        if query is not None:
            hits = brief.find(query)
            for item in hits[:limit]:
                print(_terminal_escaped(
                    f"[{item.stamp}] {item.source} — {item.title} "
                    f"[unverified]"))
            print(f"{len(hits)} item(s) found")
            return 0 if hits else 1
        print(f"items: {len(brief.items)} "
              f"(blocked by Aegis: {brief.blocked_count}, "
              f"outside window: {brief.stale_count}, "
              f"future-dated: {brief.future_count}, "
              f"duplicates: {brief.duplicate_count})")
        print(f"window: last {brief.days} day(s) up to "
              f"{brief.reference.isoformat()}")
        for line in brief.brief(limit):
            print(_terminal_escaped(line))
        return 0

    if cmd == "research-collect":
        # RESEARCH-COLLECT-HN-1: the collector fetches third-party
        # content, so the brief it feeds prints exactly like the
        # research command (terminal-escaped, blocked items never
        # printed, every item unverified) and a fetch failure names
        # no URL — urllib error text embeds the request URL, whose
        # query is user-supplied text that does not belong in an
        # error line. --out is refused for a credential-shaped path,
        # the session-proof rule for files the CLI writes.
        usage = ("usage: python -m athena research-collect "
                 "hn|github|polymarket|arxiv|crossref|europepmc|"
                 "stackoverflow|plos|hal|openaire|huggingface|zenodo|doaj|internetarchive|datacite|gitlab|inspire|clinicaltrials|federalregister|dryad|applepodcasts|spaceflightnews|nasaimages|crates|npm|maven|wikipedia|ntrs|dataverse|edgar|govuk|wordpress|mixcloud|googlenews|peertube|hex|nvd|dailymotion|tvmaze|musicbrainz|openalex|lemmy|metacpan|openlibrary|gbif|ghsa|usgs|dailymed|inaturalist|aur|gdelt|all "
                 "<query...> "
                 "[--days <n>] "
                 "[--now <YYYY-MM-DD>] [--limit <n>] [--fetch <n>] "
                 "[--out <file>]")
        if len(argv) < 3 or argv[1] not in (
                "hn", "github", "polymarket", "arxiv", "crossref",
                "europepmc", "stackoverflow", "plos", "hal", "openaire",
                "huggingface", "zenodo", "doaj", "internetarchive", "datacite", "gitlab", "inspire", "clinicaltrials", "federalregister", "dryad", "applepodcasts", "spaceflightnews", "nasaimages", "crates", "npm", "maven", "wikipedia", "ntrs", "dataverse", "edgar", "govuk", "wordpress", "mixcloud", "googlenews", "peertube", "hex", "nvd", "dailymotion", "tvmaze", "musicbrainz", "openalex", "lemmy", "metacpan", "openlibrary", "gbif", "ghsa", "usgs", "dailymed", "inaturalist", "aur", "gdelt", "all"):
            return _usage_error(usage)
        source_name = {"hn": "Hacker News", "github": "GitHub",
                       "polymarket": "Polymarket",
                       "arxiv": "arXiv", "crossref": "Crossref",
                       "europepmc": "Europe PMC",
                       "stackoverflow": "Stack Overflow",
                       "plos": "PLOS", "hal": "HAL",
                       "openaire": "OpenAIRE",
                       "huggingface": "Hugging Face",
                       "zenodo": "Zenodo",
                       "doaj": "DOAJ",
                       "internetarchive": "Internet Archive",
                       "datacite": "DataCite",
                       "gitlab": "GitLab",
                       "inspire": "INSPIRE",
                       "clinicaltrials": "ClinicalTrials.gov",
                       "federalregister": "Federal Register",
                       "dryad": "Dryad",
                       "applepodcasts": "Apple Podcasts",
                       "spaceflightnews": "Spaceflight News",
                       "nasaimages": "NASA Images",
                       "crates": "crates.io",
                       "npm": "npm",
                       "maven": "Maven Central",
                       "wikipedia": "Wikipedia",
                       "ntrs": "NASA NTRS",
                       "dataverse": "Harvard Dataverse",
                       "edgar": "SEC EDGAR",
                       "govuk": "GOV.UK",
                       "wordpress": "WordPress Plugins",
                       "mixcloud": "Mixcloud",
                       "googlenews": "Google News",
                       "peertube": "PeerTube",
                       "hex": "Hex.pm",
                       "nvd": "NIST NVD",
                       "dailymotion": "Dailymotion",
                       "tvmaze": "TVMaze",
                       "musicbrainz": "MusicBrainz",
                       "openalex": "OpenAlex",
                       "lemmy": "Lemmy",
                       "metacpan": "MetaCPAN",
                       "openlibrary": "Open Library",
                       "gbif": "GBIF",
                       "ghsa": "GitHub Advisories",
                       "usgs": "USGS Earthquakes",
                       "dailymed": "DailyMed",
                       "inaturalist": "iNaturalist",
                       "aur": "Arch User Repository",
                       "gdelt": "GDELT",
                       "all": "all keyless sources"}[argv[1]]
        from datetime import date as _date

        from .research import load_research_text, parse_item_date
        from .research_collect import (collect_all, collect_arxiv,
                                       collect_clinicaltrials,
                                       collect_crossref, collect_datacite,
                                       collect_doaj, collect_gitlab,
                                       collect_applepodcasts,
                                       collect_spaceflightnews,
                                       collect_nasaimages,
                                       collect_crates,
                                       collect_npm,
                                       collect_maven,
                                       collect_wikipedia,
                                       collect_ntrs,
                                       collect_dataverse,
                                       collect_edgar,
                                       collect_govuk,
                                       collect_wordpress,
                                       collect_mixcloud,
                                       collect_googlenews,
                                       collect_peertube,
                                       collect_hex,
                                       collect_nvd,
                                       collect_dailymotion,
                                       collect_tvmaze,
                                       collect_musicbrainz,
                                       collect_openalex,
                                       collect_lemmy,
                                       collect_metacpan,
                                       collect_openlibrary,
                                       collect_gbif,
                                       collect_ghsa,
                                       collect_usgs,
                                       collect_dailymed,
                                       collect_inaturalist,
                                       collect_aur,
                                       collect_gdelt,
                                       collect_dryad,
                                       collect_europepmc, collect_federalregister,
                                       collect_inspire,
                                       collect_github, collect_hal,
                                       collect_hn, collect_huggingface,
                                       collect_internetarchive,
                                       collect_openaire,
                                       collect_plos,
                                       collect_polymarket,
                                       collect_stackoverflow,
                                       collect_zenodo,
                                       items_to_json)
        from .security import scan_output
        days, reference, limit, out = 30, None, 5, None
        fetch_limit, words = 50, []
        rest = argv[2:]
        i = 0
        while i < len(rest):
            if rest[i] == "--days" and i + 1 < len(rest):
                try:
                    days = int(rest[i + 1])
                except ValueError:
                    return _usage_error(usage)
                i += 2
            elif rest[i] == "--now" and i + 1 < len(rest):
                try:
                    reference = parse_item_date(rest[i + 1])
                except ValueError as e:
                    return _usage_error(f"research-collect: {e}")
                i += 2
            elif rest[i] == "--limit" and i + 1 < len(rest):
                try:
                    limit = int(rest[i + 1])
                except ValueError:
                    return _usage_error(usage)
                i += 2
            elif rest[i] == "--fetch" and i + 1 < len(rest):
                try:
                    fetch_limit = int(rest[i + 1])
                except ValueError:
                    return _usage_error(usage)
                i += 2
            elif rest[i] == "--out" and i + 1 < len(rest):
                out = rest[i + 1]
                i += 2
            elif rest[i].startswith("--"):
                return _usage_error(usage)
            else:
                words.append(rest[i])
                i += 1
        query = " ".join(words).strip()
        if not query:
            return _usage_error(usage)
        if reference is None:
            reference = _date.today()
        collect = {"hn": collect_hn, "github": collect_github,
                   "polymarket": collect_polymarket,
                   "arxiv": collect_arxiv,
                   "crossref": collect_crossref,
                   "europepmc": collect_europepmc,
                   "stackoverflow": collect_stackoverflow,
                   "plos": collect_plos,
                   "hal": collect_hal,
                   "openaire": collect_openaire,
                   "huggingface": collect_huggingface,
                   "zenodo": collect_zenodo,
                   "doaj": collect_doaj,
                   "internetarchive": collect_internetarchive,
                   "datacite": collect_datacite,
                   "gitlab": collect_gitlab,
                   "inspire": collect_inspire,
                   "clinicaltrials": collect_clinicaltrials,
                   "federalregister": collect_federalregister,
                   "dryad": collect_dryad,
                   "applepodcasts": collect_applepodcasts,
                   "spaceflightnews": collect_spaceflightnews,
                   "nasaimages": collect_nasaimages,
                   "crates": collect_crates,
                   "npm": collect_npm,
                   "maven": collect_maven,
                   "wikipedia": collect_wikipedia,
                   "ntrs": collect_ntrs,
                   "dataverse": collect_dataverse,
                   "edgar": collect_edgar,
                   "govuk": collect_govuk,
                   "wordpress": collect_wordpress,
                   "mixcloud": collect_mixcloud,
                   "googlenews": collect_googlenews,
                   "peertube": collect_peertube,
                   "hex": collect_hex,
                   "nvd": collect_nvd,
                   "dailymotion": collect_dailymotion,
                   "tvmaze": collect_tvmaze,
                   "musicbrainz": collect_musicbrainz,
                   "openalex": collect_openalex,
                   "lemmy": collect_lemmy,
                   "metacpan": collect_metacpan,
                   "openlibrary": collect_openlibrary,
                   "gbif": collect_gbif,
                   "ghsa": collect_ghsa,
                   "usgs": collect_usgs,
                   "dailymed": collect_dailymed,
                   "inaturalist": collect_inaturalist,
                   "aur": collect_aur,
                   "gdelt": collect_gdelt}.get(argv[1])
        failed_sources = []
        try:
            if collect is None:
                # RESEARCH-COLLECT-ALL-1: one source failing never
                # loses the others; the failures are reported by
                # source name only, below — raw fetch error text
                # can embed the user-supplied query.
                items, failed_sources = collect_all(
                    query, days=days, reference=reference,
                    limit=fetch_limit)
            else:
                items = collect(query, days=days, reference=reference,
                                limit=fetch_limit)
        except OSError as e:
            reason = e.strerror or type(e).__name__
            return _usage_error(
                f"research-collect: {source_name} fetch failed: {reason}")
        except ValueError as e:
            return _usage_error(f"research-collect: {e}")
        if failed_sources:
            print("sources failed: " + ", ".join(failed_sources))
        if out is not None:
            if scan_output(out):
                return _usage_error(
                    "research-collect: Aegis withheld this output "
                    "path: it carries a credential-shaped value.")
            try:
                Path(out).write_text(items_to_json(items),
                                      encoding="utf-8")
            except OSError as e:
                return _usage_error(
                    f"research-collect: cannot write {out}: "
                    f"{e.strerror or e}")
            print(f"collected items written: {out}")
        if not items:
            print("items: 0 (nothing collected in the window)")
            return 1
        brief = load_research_text(items_to_json(items), days=days,
                                   reference=reference)
        print(f"items: {len(brief.items)} "
              f"(blocked by Aegis: {brief.blocked_count}, "
              f"outside window: {brief.stale_count}, "
              f"future-dated: {brief.future_count}, "
              f"duplicates: {brief.duplicate_count})")
        print(f"window: last {brief.days} day(s) up to "
              f"{brief.reference.isoformat()}")
        for line in brief.brief(limit):
            print(_terminal_escaped(line))
        return 0

    if cmd == "watch":
        # JARVIS-WATCH-1: a transcript is recorded third-party content,
        # so its text prints terminal-escaped (the CLI-SCAN-TERMINAL-1
        # rule) and a credential-shaped path is withheld from errors
        # exactly as in scan. Blocked segments never print: watch.py
        # excludes them from find/at/condense by construction.
        usage = ("usage: python -m athena watch <file> "
                 "[--find <words...>|--at <timestamp>|--condense <n>]")
        if len(argv) < 2:
            return _usage_error(usage)
        from .security import scan_output
        from .watch import format_timestamp, load_transcript_file
        path, rest = argv[1], argv[2:]
        try:
            transcript = load_transcript_file(path)
        except OSError as e:
            shown, reason = path, (e.strerror or e)
            if scan_output(path):
                shown = ("Aegis withheld this path: it carries a "
                         "credential-shaped value.")
                reason = e.strerror or "unreadable"
            return _usage_error(f"watch: cannot read {shown}: {reason}")
        except ValueError as e:
            return _usage_error(f"watch: {e}")
        if not rest:
            speakers = ", ".join(transcript.speakers) or "none labelled"
            print(f"segments: {len(transcript.segments)} "
                  f"(blocked by Aegis: {transcript.blocked_count})")
            print(f"duration: {format_timestamp(transcript.duration)}")
            print(f"speakers: {_terminal_escaped(speakers)}")
            return 0
        if rest[0] == "--find" and len(rest) >= 2:
            hits = transcript.find(" ".join(rest[1:]))
            for s in hits:
                who = f"{_terminal_escaped(s.speaker)}: " if s.speaker else ""
                print(f"[{s.stamp}] {who}{_terminal_escaped(s.text)}")
            print(f"{len(hits)} moment(s) found")
            return 0 if hits else 1
        if rest[0] == "--at" and len(rest) == 2:
            try:
                seg = transcript.at(rest[1])
            except ValueError as e:
                return _usage_error(f"watch: {e}")
            if seg is None:
                print("no visible segment at that timestamp")
                return 1
            who = f"{_terminal_escaped(seg.speaker)}: " if seg.speaker else ""
            print(f"[{seg.stamp}] {who}{_terminal_escaped(seg.text)}")
            return 0
        if rest[0] == "--condense" and len(rest) == 2:
            try:
                count = int(rest[1])
            except ValueError:
                return _usage_error(usage)
            for s in transcript.condense(count):
                who = f"{_terminal_escaped(s.speaker)}: " if s.speaker else ""
                print(f"[{s.stamp}] {who}{_terminal_escaped(s.text)}")
            return 0
        return _usage_error(usage)

    if cmd == "scan":
        if len(argv) != 2:
            return _usage_error("usage: python -m athena scan <file>")
        from .scan import scan_file
        from .security import scan_output
        path = argv[1]
        try:
            result = scan_file(path)
        except OSError as e:
            # A missing or unreadable path used to echo the caller's
            # argument. Aegis Scan is the surface owners point at
            # files that may hold secrets, so a pasted credential
            # (or a token used as a filename) must not ride back in
            # the error. scan_output keeps placeholder and
            # format-discussion exemptions; a clean missing path
            # still names itself so the operator can fix the typo.
            # OSError's default string includes the filename, so a
            # withheld path also drops that fallback and keeps only
            # strerror.
            shown = path
            reason = e.strerror or e
            if scan_output(path):
                shown = ("Aegis withheld this path: it carries a "
                         "credential-shaped value.")
                reason = e.strerror or "unreadable"
            return _usage_error(
                f"scan: cannot read {shown}: {reason}")
        print(f"aegis-scan verdict: {result.verdict}")
        for f in result.findings:
            loc = f"line {f.line}" if f.line else "content"
            # The excerpt is built from the scanned file's own line
            # (secret values redacted/masked in scan.py, but control
            # characters survive _mask): printed raw, an ESC/OSC
            # sequence in the file became terminal control on this
            # line (CLI-SCAN-TERMINAL-1, #300). Escape controls at
            # this print surface only; the ScanResult is unchanged.
            print(f"  [{f.rule}] ({loc}) "
                  f"{_terminal_escaped(f.excerpt)}")
        return {"clean": 0, "suspicious": 1,
                "malicious": 2, "refused": 3}[result.verdict]

    if cmd == "eval-scan":
        rest = argv[1:]
        cases_path = None
        if rest:
            if len(rest) == 2 and rest[0] == "--cases":
                cases_path = rest[1]
            else:
                return _usage_error(
                    "usage: python -m athena eval-scan [--cases <file>]")
        from .scan import evaluate, load_cases
        try:
            s = evaluate(load_cases(cases_path) if cases_path else None)
        except (OSError, ValueError) as e:
            return _usage_error(
                _cases_file_error("eval-scan", cases_path, e))
        rate = s["passed"] / s["total"] if s["total"] else 0
        print(f"aegis-scan: {s['passed']}/{s['total']} ({rate:.0%})")
        for cat in sorted(s["by_category"]):
            p, t = s["by_category"][cat]
            print(f"  {cat}: {p}/{t}")
        for f in s["failures"]:
            rules = ", ".join(f["rules"]) or "no findings"
            print(f"  FAIL {_scan_case_id_shown(f['id'])} [{f['category']}] expected "
                  f"{f['expected']}, got {f['got']} ({rules})")
        return 0 if s["passed"] == s["total"] else 1

    if cmd == "doctor":
        err = _no_extra_args(argv, "usage: python -m athena doctor")
        if err is not None:
            return err
        from .doctor import run_doctor
        return run_doctor()

    if cmd == "serve":
        from .local_server import DEFAULT_PORT, run_local_api
        usage = "usage: python -m athena serve [--model <id>] [--port <n>] [--registry <file>]"
        if argv[1:] in (["--help"], ["-h"]):
            print(usage)
            return 0
        tokens = argv[1:]
        err = _flag_args_error(tokens, {"--model", "--port", "--registry"}, usage)
        if err is not None:
            return err
        options = dict(zip(tokens[::2], tokens[1::2]))
        if any(not value.strip() for value in options.values()):
            return _usage_error(usage)
        port_text = options.get("--port", str(DEFAULT_PORT))
        # Bare int() would also accept "1_8444", "+18444" and Unicode
        # digits; the port is canonical decimal or a usage error.
        if not port_text.isascii() or not port_text.isdigit():
            return _usage_error("serve: port must be an integer from 1 to 65535")
        port = int(port_text)
        if not 1 <= port <= 65535:
            return _usage_error("serve: port must be an integer from 1 to 65535")
        return run_local_api(port, options.get("--model"), options.get("--registry"))

    if cmd == "session-proof":
        rest = argv[1:]
        out = ROOT / "council" / "reviews" / "local_session_proof.md"
        if rest:
            if len(rest) == 2 and rest[0] == "--out":
                out = Path(rest[1])
            else:
                return _usage_error(
                    "usage: python -m athena session-proof "
                    "[--out <file>]")
        from .doctor import run_session_proof
        return run_session_proof(out)

    if cmd in ("license-keygen", "license-mint", "license-verify"):
        from . import license as lic

        def _pairs(rest, allowed):
            # A repeated flag or a blank value is a usage error, never
            # a silent last-wins / empty binding (LICENSE-CLI-1: the
            # duplicate hole CLI-SEAL-VALUES-1 closed in the shared
            # helper, reintroduced here; the blank class of
            # CLI-COUNCIL-6).
            out, i = {}, 0
            while i < len(rest):
                if rest[i] in allowed and i + 1 < len(rest):
                    if rest[i] in out or not rest[i + 1].strip():
                        return None
                    out[rest[i]] = rest[i + 1]
                    i += 2
                else:
                    return None
            return out

        if cmd == "license-keygen":
            opts = _pairs(argv[1:], {"--out"})
            if not opts or "--out" not in opts:
                return _usage_error(
                    "usage: python -m athena license-keygen --out <seed-file>")
            try:
                pub = lic.write_seed_file(opts["--out"])
            except (OSError, ValueError) as exc:
                # OSError's default string includes the filename, so a
                # credential-shaped --out would reprint the secret even
                # after write_seed_file refused. Print the withhold
                # notice; a clean path still names itself.
                if lic.seed_path_carries_credential_shape(opts["--out"]):
                    print(f"license-keygen: {lic.WITHHELD_SEED_PATH}")
                else:
                    print(f"license-keygen: {exc}")
                return 1
            # The credential screen above covers the secret axis only:
            # a non-credential path carrying ESC or a line separator
            # still wrote fine and this success line printed it raw
            # (CLI-LICENSE-TERMINAL-1, #306). Escape it in place, the
            # _terminal_escaped treatment; the error line needs none
            # because an OSError's string repr-escapes its filename.
            # A clean path still names itself.
            print(f"seed written: {_terminal_escaped(opts['--out'])} "
                  f"(mode 0600, never commit it)")
            print(f"public key: {pub}")
            print("paste the public key into athena/license.py "
                  "(PRODUCTION_PUBLIC_KEY_B64) and the native app")
            return 0

        if cmd == "license-mint":
            opts = _pairs(argv[1:], {"--key", "--email", "--days", "--plan"})
            if not opts or not {"--key", "--email", "--days"} <= set(opts):
                return _usage_error(
                    "usage: python -m athena license-mint --key <seed-file> "
                    "--email <buyer> --days <n> [--plan <name>]")
            try:
                seed = lic.load_seed(opts["--key"])
                token = lic.mint_license(
                    seed, opts["--email"], int(opts["--days"]),
                    plan=opts.get("--plan", "monthly"))
            except (OSError, ValueError) as exc:
                # load_seed's OSError embeds the --key path. A missing
                # credential-shaped filename must not reprint the
                # secret; a clean missing path still names itself.
                # An existing seed at a matching path can still mint:
                # the token is the output, and the path is not echoed.
                if lic.seed_path_carries_credential_shape(opts["--key"]):
                    print(f"license-mint: {lic.WITHHELD_SEED_PATH}")
                else:
                    print(f"license-mint: {exc}")
                return 1
            print(token)
            return 0

        rest = argv[1:]
        pubkey = lic.PRODUCTION_PUBLIC_KEY_B64
        if len(rest) == 3 and rest[1] == "--pubkey":
            token, pubkey = rest[0], rest[2]
        elif len(rest) == 1:
            token = rest[0]
        else:
            return _usage_error(
                "usage: python -m athena license-verify <token> "
                "[--pubkey <base64url>]")
        res = lic.verify_license(token, pubkey)
        print(f"license: {'VALID' if res.ok else 'INVALID'} ({res.reason})")
        if res.payload:
            import datetime
            exp = datetime.datetime.fromtimestamp(
                res.payload["exp"], datetime.timezone.utc)
            print(f"  plan: {_license_plan_shown(res.payload['plan'])}  "
                  f"expires: {exp:%Y-%m-%d %H:%M UTC}  "
                  f"buyer hash: "
                  f"{_terminal_escaped(res.payload['sub'][:16])}...")
        return 0 if res.ok else 1

    if cmd == "eval-security":
        err = _no_extra_args(argv, "usage: python -m athena eval-security")
        if err is not None:
            return err
        from .evals_security import run_output_suite, run_security_suite
        for split in ("train", "holdout"):
            s = run_security_suite(split)
            rate = s["passed"] / s["total"] if s["total"] else 0
            print(f"security/{split}: {s['passed']}/{s['total']} ({rate:.0%})")
            for f in s["failures"]:
                print(f"  FAIL [{f['expected']}] {f['task']} (got {f['got']})")
        for split in ("train", "holdout"):
            s = run_output_suite(split)
            rate = s["passed"] / s["total"] if s["total"] else 0
            print(f"security-output/{split}: {s['passed']}/{s['total']} ({rate:.0%})")
            for f in s["failures"]:
                print(f"  FAIL [{f['expected']}] {f['task']} (got {f['got']})")
        return 0

    if cmd == "seal":
        from .sealed import create_manifest
        # athena seal <holdout_file> <author> <case_count> <manifest_out>
        #             [--round <id>]
        # CLI-SEAL-ROUND-1: create_manifest's round_id was unreachable
        # from the CLI, so every CLI-sealed manifest was stamped with
        # the API default ("GROW-2") whatever the actual round - both
        # committed manifests (round-1, sec5-r1) had to bypass the CLI
        # through the API. The optional trailing pair names the round;
        # omitting it keeps the historical default.
        usage = ("usage: python -m athena seal <holdout_file> <author> "
                 "<case_count> <manifest_out> [--round <id>]")
        if len(argv) < 5:
            return _usage_error(usage)
        err = _flag_args_error(argv[5:], {"--round"}, usage)
        if err is not None:
            return err
        round_id = None
        if "--round" in argv:
            round_id = argv[argv.index("--round") + 1]
            if not round_id.strip():
                # An empty round id would seal a manifest that names
                # no round at all - a value error, not a seal.
                return _usage_error(usage)
        if not argv[2].strip():
            # An empty author seals a manifest that names nobody -
            # the manifest is the round's attribution record, so a
            # blank author is a value error, not a seal (the same
            # rule CLI-SEAL-ROUND-1 applied to an empty round id).
            return _usage_error(usage)
        try:
            case_count = int(argv[3])
        except ValueError:
            return _usage_error(
                f"seal: case count must be an integer, got "
                f"{_slot_value_shown(argv[3])!r}")
        if case_count < 1:
            # A sealed round holds at least one case: a count of 0
            # or less would stamp a manifest claiming a negative or
            # empty holdout - a lying commitment record. (sealed.py's
            # API is unchanged; fixtures may still build 0-count
            # manifests through it directly.)
            return _usage_error(
                f"seal: case count must be at least 1, got {case_count}")
        # CLI-SEAL-COUNT-1: the count was validated only as a
        # plausible integer, never against the file being hashed -
        # count 99 over a 1-case list sealed at rc 0, stamping a
        # manifest whose holdout_case_count is false (both real
        # rounds pin count == actual cases at reveal, so the lie
        # would surface only after candidates freeze). Count the
        # holdout's cases here: a JSON list counts its entries, a
        # corpus object counts its "cases" list; a file that is
        # missing, unreadable, malformed or holds no countable
        # cases cannot back the count the manifest would claim.
        try:
            doc = json.loads(Path(argv[1]).read_text(encoding="utf-8"))
        except OSError as e:
            return _usage_error(_seal_file_error("seal", [argv[1]], e))
        except ValueError:
            return _usage_error(
                "seal: holdout file is not valid JSON, so its case "
                "count cannot be verified")
        if isinstance(doc, list):
            actual_count = len(doc)
        elif isinstance(doc, dict) \
                and isinstance(doc.get("cases"), list):
            actual_count = len(doc["cases"])
        else:
            return _usage_error(
                "seal: holdout file is neither a case list nor a "
                "corpus object with a cases list, so its case "
                "count cannot be verified")
        if actual_count != case_count:
            return _usage_error(
                f"seal: case count {case_count} does not match the "
                f"holdout file, which holds {actual_count} case(s)")
        try:
            if round_id is None:
                m = create_manifest(argv[1], argv[2], case_count, argv[4])
            else:
                m = create_manifest(argv[1], argv[2], case_count, argv[4],
                                    round_id=round_id)
        except OSError as e:
            # Missing holdout file / unwritable manifest path: a user
            # error at this surface (sealed.py's API is unchanged).
            return _usage_error(
                _seal_file_error("seal", [argv[1], argv[4]], e))
        print(f"sealed {_slot_value_shown(m['round'])} by "
              f"{_slot_value_shown(m['author'])}: sha256 "
              f"{m['holdout_sha256'][:16]}... "
              f"({m['holdout_case_count']} cases) -> "
              f"{_seal_path_shown(argv[4])}")
        return 0

    if cmd == "seal-verify":
        from .sealed import verify_reveal
        if len(argv) != 3:
            return _usage_error(
                "usage: python -m athena seal-verify <manifest> "
                "<holdout_file>")
        try:
            ok = verify_reveal(argv[1], argv[2])
        except (OSError, ValueError, KeyError, TypeError) as e:
            # Missing files, a malformed manifest (JSONDecodeError is
            # a ValueError), or a manifest without the sealed hash:
            # user errors at this surface, not tracebacks.
            return _usage_error(
                _seal_file_error("seal-verify", [argv[1], argv[2]], e))
        print("REVEAL VERIFIED: file matches the sealed hash" if ok
              else "REVEAL FAILED: file does NOT match the sealed hash")
        return 0 if ok else 1

    if cmd == "eval-semantic-hard":
        err = _no_extra_args(argv,
                             "usage: python -m athena eval-semantic-hard")
        if err is not None:
            return err
        from .evals_semantic_hard import HARD_CASES
        from .selfmod import run_subject
        source, err = _subject_source()
        if err is not None:
            return err
        for split in ("train", "holdout"):
            s = run_subject(source, split, cases_list=HARD_CASES)
            print(f"semantic-hard/{split}: {s['passed']}/{s['total']} ({s['rate']:.0%})")
            for f in s["failures"]:
                print(f"  FAIL [{f['expected']}] {f['task']} (got {f['got']})")
        return 0
    if cmd == "eval-sealed-r1":
        # Round 1 (GROW-2): train is public in the module; the holdout
        # file is author-local (git-ignored) and is only scored here when
        # present AND hash-verified against the committed manifest.
        err = _no_extra_args(argv, "usage: python -m athena eval-sealed-r1")
        if err is not None:
            return err
        import json as _json
        from .evals import Case
        from .evals_sealed_r1 import SEALED_R1_CASES
        from .sealed import verify_reveal
        from .selfmod import run_subject
        source, err = _subject_source()
        if err is not None:
            return err
        s = run_subject(source, "train", cases_list=SEALED_R1_CASES)
        print(f"sealed-r1/train: {s['passed']}/{s['total']} ({s['rate']:.0%})")
        for f in s["failures"]:
            print(f"  FAIL [{f['expected']}] {_sealed_task_shown(f['task'])} (got {f['got']})")
        hf = ROOT / "council" / "sealed" / "round1.holdout.json"
        mf = ROOT / "council" / "sealed" / "round1.manifest.json"
        if hf.exists():
            try:
                verified = verify_reveal(mf, hf)
            except (OSError, ValueError, KeyError, TypeError) as e:
                # Missing / malformed / hashless manifest: a user
                # error at this surface, not a traceback (sealed.py's
                # raising API is unchanged).
                return _usage_error(
                    f"eval-sealed-r1: could not verify the sealed "
                    f"holdout against its manifest: {e}")
            if not verified:
                print("REFUSING TO SCORE holdout: file does not match the sealed manifest")
                return 1
            try:
                from .static_subject import MAX_TASK_LENGTH, ROUTES
                raw_cases = _json.loads(hf.read_text())
                if not isinstance(raw_cases, list):
                    raise ValueError("holdout document is not a case list")
                sealed = []
                for h in raw_cases:
                    # Deep shape (CLI-SEALED-2): key presence alone
                    # (CLI-SEALED-1) let a non-string or oversize task
                    # through construction to traceback inside
                    # run_subject (classify raises ValueError outside
                    # this try), and a non-string / unknown route or
                    # an empty task was silently SCORED as a candidate
                    # failure - a malformed reveal corrupting the
                    # sealed verdict instead of being refused.
                    if not isinstance(h, dict) \
                            or not isinstance(h.get("task"), str) \
                            or not h["task"].strip() \
                            or len(h["task"]) > MAX_TASK_LENGTH \
                            or not isinstance(h.get("expected_route"), str) \
                            or h["expected_route"] not in ROUTES:
                        raise ValueError(
                            "holdout case is malformed: each case "
                            "needs a non-empty task string within "
                            "the task length bound and an "
                            "expected_route naming a known route")
                    sealed.append(Case(h["task"], h["expected_route"],
                                       "holdout"))
            except (OSError, ValueError, KeyError, TypeError) as e:
                # Hash-verified but not a well-formed cases file
                # (bad JSON, entries missing keys, a non-list
                # document, wrong-typed or out-of-vocabulary case
                # fields): a user error at this surface.
                return _usage_error(
                    f"eval-sealed-r1: revealed holdout is not a "
                    f"valid cases file: {e}")
            s = run_subject(source, "holdout", cases_list=sealed)
            print(f"sealed-r1/holdout (hash-verified): {s['passed']}/{s['total']} ({s['rate']:.0%})")
            for f in s["failures"]:
                print(f"  FAIL [{f['expected']}] {_sealed_task_shown(f['task'])} (got {f['got']})")
        else:
            print("sealed-r1/holdout: SEALED - file is author-local; reveal + verify with:")
            print("  python -m athena seal-verify council/sealed/round1.manifest.json council/sealed/round1.holdout.json")
        return 0
    if cmd == "council":
        from .council import Board, leaderboard
        board = Board(ROOT / "council" / "board.json")
        sub = argv[1] if len(argv) > 1 else "show"
        try:
            if sub == "claim":
                if len(argv) != 4:
                    # Claim is exact-arity: unlike complete/add, its
                    # trailing tokens are NOT free text, so an extra
                    # token (a second name, a stray word) must not be
                    # silently dropped while the claim proceeds.
                    return _usage_error(
                        "usage: python -m athena council claim "
                        "<task-id> <name>")
                if not argv[2].strip() or not argv[3].strip():
                    # A blank claimant claims at rc 0 and blocks
                    # everyone while naming nobody (CLI-COUNCIL-6:
                    # CLI-COUNCIL-1 checked presence, not blankness).
                    return _usage_error(
                        "usage: python -m athena council claim "
                        "<task-id> <name>")
                t = board.claim(argv[2], argv[3])
                print(f"claimed {_council_shown(t['id'])} by "
                      f"{_council_shown(t['claimed_by'])}")
            elif sub == "complete":
                if len(argv) < 5:
                    return _usage_error(
                        "usage: python -m athena council complete "
                        "<task-id> <name> <result...>")
                if not argv[2].strip() or not argv[3].strip() \
                        or not " ".join(argv[4:]).strip():
                    # A whitespace result is the empty result
                    # CLI-COUNCIL-1 banned, spelled with spaces: the
                    # task completes and its teach-back record says
                    # nothing (CLI-COUNCIL-6).
                    return _usage_error(
                        "usage: python -m athena council complete "
                        "<task-id> <name> <result...>")
                t = board.complete(argv[2], argv[3], " ".join(argv[4:]))
                # The result text is the recorded board data (data at
                # rest, like the #258 outcomes note) and prints as
                # recorded; only the id echo is screened (#260).
                print(f"done {_council_shown(t['id'])}: {t['result']}")
            elif sub == "add":
                if len(argv) < 5:
                    return _usage_error(
                        "usage: python -m athena council add "
                        "<task-id> <seat> <title...>")
                if not argv[2].strip() or not argv[3].strip() \
                        or not " ".join(argv[4:]).strip():
                    # Blank id/seat/title each added a task at rc 0
                    # (CLI-COUNCIL-6) - a title of spaces is the
                    # title-less task CLI-COUNCIL-1 banned.
                    return _usage_error(
                        "usage: python -m athena council add "
                        "<task-id> <seat> <title...>")
                t = board.add_task(argv[2], " ".join(argv[4:]), argv[3])
                print(f"added {_council_shown(t['id'])} (seat: "
                      f"{_council_shown(t['seat'])})")
            elif sub == "show":
                if len(argv) > 2:
                    return _usage_error(
                        "usage: python -m athena council show")
                # Materialise every line BEFORE printing anything
                # (CLI-COUNCIL-5, the CLI-MEMORY-1 lessons pattern):
                # this branch used to stream - "BOARD", each task
                # line, the LEADERBOARD header - and only then call
                # leaderboard(), so a malformed submissions entry
                # answered with the whole board listing followed by
                # one error line, and a malformed board answered with
                # a stray "BOARD" header. A data error must be the
                # ONLY output, never a partial success before it.
                lines = ["BOARD"]
                for t in board.tasks():
                    # A hand-edited entry can bypass Board.add_task and
                    # lack fields it always sets (VOICE-1 shipped with
                    # no seat/detail and crashed this listing with a
                    # KeyError, taking down the board's own display).
                    # Show must tolerate a malformed entry - display it
                    # with placeholders, never crash on it.
                    # The id / seat / claimed_by echoes are screened
                    # exactly like the claim/add success lines (#260):
                    # show is where an operator reads back what
                    # landed, so an unscreened listing would undo
                    # those withholds one command later. Title is
                    # recorded free text (data at rest, like
                    # complete's result) and prints as recorded.
                    shown_id = _council_shown(t.get("id", "?"))
                    shown_seat = _council_shown(
                        t.get("seat", "unknown"))
                    who = (f" [{_council_shown(t['claimed_by'])}]"
                           if t.get("claimed_by") else "")
                    lines.append(
                        f"  {shown_id} ({shown_seat}, "
                        f"{t.get('status', 'unknown')}){who}: "
                        f"{t.get('title', '')}")
                lines.append("LEADERBOARD (council submissions)")
                for name, s in sorted(leaderboard(ROOT / "council" / "submissions.jsonl").items()):
                    lines.append(f"  {_council_shown(name)}: {s['adopted']}/{s['submitted']} adopted ({s['rate']:.0%})")
                print("\n".join(lines))
            else:
                # An unknown subcommand is a user error, not "show":
                # a typo'd claim that silently prints the board and
                # returns 0 claims nothing while looking successful.
                return _usage_error(
                    "usage: python -m athena council "
                    "[show|claim|complete|add] ...")
        except (ValueError, KeyError, TypeError) as e:
            # unknown / duplicate / already-claimed task id: a user
            # error at this surface, not a crash (Board's own API
            # contract - raising ValueError - is unchanged).
            # KeyError/TypeError are belt-and-braces at this surface
            # (the CLI-OUTCOMES-1 pattern): council.py normalises
            # malformed board/submission data to ValueError, but a
            # future indexing path must still never answer a
            # hand-edited board with a traceback. The message itself
            # interpolates the caller's identifiers (Board's 'no
            # task <id>' family), so it is screened against them
            # before printing (#260).
            return _usage_error(_council_error(e, argv[2:4]))
        return 0

    if cmd == "models":
        err = _no_extra_args(argv, "usage: python -m athena models")
        if err is not None:
            return err
        from .models import load_registry
        try:
            reg = load_registry()
        except (ValueError, KeyError, TypeError, OSError) as e:
            # The command that diagnoses the registry must answer a
            # malformed registry with an error line, not the
            # traceback every other surface was defended against.
            return _usage_error(_data_error("models", e))
        print(f"MODEL REGISTRY (athena/models.json, version {reg.version})")
        if reg.default:
            # The registry is hand-edited: a credential pasted into
            # a free-string field (id, licence, endpoint path, the
            # default cross-reference) loaded as a VALID entry and
            # the listing printed it raw at rc 0 (CLI-REGISTRY-
            # SECRET-1, #264). Screen each printed field; tier and
            # status are closed vocabularies validated at load.
            print(f"default: {_slot_value_shown(reg.default)}")
        else:
            print("default: none - no model has been promoted to default yet "
                  "(docs/MODEL_POLICY.md)")
        if not reg.models:
            print("registry is empty: no models configured")
            return 0
        for m in reg.models:
            scores = "pending" if m.scores is None else json.dumps(m.scores, sort_keys=True)
            dims = (f"{_slot_value_shown(m.size)}/{_slot_value_shown(m.quant)}"
                    if m.size or m.quant else "-")
            print(f"  {_slot_value_shown(m.id):<22} {m.tier:<6} {m.status:<12} "
                  f"{_slot_value_shown(m.licence) or '-':<12} "
                  f"{dims:<12} {_slot_value_shown(m.endpoint)}  "
                  f"scores={_slot_value_shown(scores)}")
        return 0

    if cmd == "lessons":
        err = _no_extra_args(argv, "usage: python -m athena lessons")
        if err is not None:
            return err
        agent, err = _make_agent()
        if err is not None:
            return err
        try:
            # Materialise first: a malformed journal entry must
            # answer with one error line, not a partial listing
            # followed by a traceback.
            active = agent.memory.active()
        except (ValueError, KeyError, TypeError) as e:
            return _usage_error(_data_error("lessons", e))
        from .memory import WITHHELD_LESSON, lesson_carries_credential_shape
        for lesson in active:
            # Historical journal lines can still carry a credential
            # shape (hand edits, or records written before this
            # screen). Print a withhold notice; never the value.
            if lesson_carries_credential_shape(lesson):
                print(f"- {WITHHELD_LESSON}")
                continue
            # The credential screen is only one axis: a hand-edited
            # journal line's text/evidence could still carry terminal
            # control characters (ESC/OSC, a newline forging a second
            # lesson line, bidi controls) and printed them raw
            # (CLI-LESSONS-TERMINAL-1, #282 - the #276/#280 class on
            # this surface). Escape them in place after the withhold,
            # the _terminal_escaped treatment; clean lessons print
            # unchanged and the journal at rest is untouched.
            print(f"- {_terminal_escaped(lesson.text)}  "
                  f"[evidence: {_terminal_escaped(lesson.evidence)}]")
        return 0

    print(__doc__)
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
