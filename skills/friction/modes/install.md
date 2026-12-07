# Friction install

Add one line to the user's agent instruction files. The line makes agents log friction on their own. Write no file before the user says yes.

## 1. Check the files

```sh
node <skill-base-dir>/scripts/friction.mjs install --check
```

The script first prints the instruction line as `line: <text>`. Then it prints one line for each target: `present`, `missing`, or `skipped`. Show the user the instruction line and the target lines.

- If all targets are `skipped`, tell the user that no agent config folder was found, and stop.
- If no target is `missing`, tell the user that the line is already there, and stop.

## 2. Ask the user

Ask the user to approve the write to each `missing` file: `yes` or `no`. Do not run step 3 before the user says yes. If the user says no, stop.

## 3. Install the line

```sh
node <skill-base-dir>/scripts/friction.mjs install
```

Print the script output as it is.
