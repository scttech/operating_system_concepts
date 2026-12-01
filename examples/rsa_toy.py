"""Textbook RSA with tiny primes: make a key pair, encrypt and decrypt, sign and verify. Far too small to be secure: see the last line."""

P, Q, E = 61, 53, 17


def mod_pow(base, exp, m):
    result, base = 1, base % m
    while exp > 0:                                       # (2) square-and-multiply: about log2(exp) steps, not exp steps
        if exp & 1:
            result = result * base % m
        base = base * base % m
        exp >>= 1
    return result


def mod_inverse(a, m):
    old_r, r, old_s, s = a, m, 1, 0                      # (1) extended Euclid finds d with e * d = 1 (mod phi)
    while r:
        q = old_r // r
        old_r, r = r, old_r - q * r
        old_s, s = s, old_s - q * s
    return old_s % m


def digest(text, n):
    h = 7                                                # a toy stand-in for a real hash such as SHA-256, small enough to sign
    for ch in text:
        h = (h * 31 + ord(ch)) & 0xFFFFFFFF
    return h % n


n, phi = P * Q, (P - 1) * (Q - 1)
d = mod_inverse(E, phi)
print(f"p = {P}, q = {Q}")
print(f"n = p x q = {n}, phi(n) = (p-1)(q-1) = {phi}")
print(f"public key  (e, n) = ({E}, {n})")
print(f"private key (d, n) = ({d}, {n}), check: e x d mod phi = {E * d % phi}")

message = "HI!"
numbers = [ord(c) for c in message]
cipher = [mod_pow(m, E, n) for m in numbers]             # (3) anyone can encrypt with the public key
plain = [mod_pow(c, d, n) for c in cipher]               # (4) only the holder of d can decrypt
print(f'message "{message}" as numbers: {" ".join(map(str, numbers))}')
print(f"encrypted with (e, n): {' '.join(map(str, cipher))}")
print(f'decrypted with (d, n): {" ".join(map(str, plain))} -> "{"".join(map(chr, plain))}"')

signed = "Pay Bob 10 dollars"
signature = mod_pow(digest(signed, n), d, n)            # (5) signing uses the private key; checking uses the public one
print(f'signature on "{signed}": {signature}')
for text in (signed, "Pay Bob 99 dollars"):
    print(f'verify "{text}": {mod_pow(signature, E, n) == digest(text, n)}')

tries, f = 0, 2
while n % f:                                             # (6) why real keys are 2048 bits or more: a small n is factored at once
    tries += 1
    f += 1
print(f"an attacker factors {n} = {f} x {n // f} after {tries + 1} trial divisions, and can then compute d")
