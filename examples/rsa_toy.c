/* Textbook RSA with tiny primes: make a key pair, encrypt and decrypt, sign and verify. Far too small to be secure: see the last line. Runs anywhere. */
#include <stdint.h>
#include <stdio.h>
#include <string.h>

#define P 61
#define Q 53
#define E 17

static uint64_t mod_pow(uint64_t base, uint64_t exp, uint64_t m) {
    uint64_t result = 1;
    base %= m;
    while (exp > 0) {                                   /* (2) square-and-multiply: about log2(exp) steps, not exp steps */
        if (exp & 1) result = result * base % m;
        base = base * base % m;
        exp >>= 1;
    }
    return result;
}

static int64_t mod_inverse(int64_t a, int64_t m) {
    int64_t old_r = a, r = m, old_s = 1, s = 0;         /* (1) extended Euclid finds d with e * d = 1 (mod phi) */
    while (r) {
        int64_t q = old_r / r, t;
        t = r; r = old_r - q * r; old_r = t;
        t = s; s = old_s - q * s; old_s = t;
    }
    return ((old_s % m) + m) % m;
}

static uint64_t digest(const char *text, uint64_t n) {
    uint32_t h = 7;                                      /* a toy stand-in for a real hash such as SHA-256, small enough to sign */
    for (const unsigned char *c = (const unsigned char *)text; *c; c++) h = h * 31u + *c;
    return h % n;
}

int main(void) {
    const uint64_t n = P * Q, phi = (P - 1) * (Q - 1);
    const uint64_t d = (uint64_t)mod_inverse(E, (int64_t)phi);
    printf("p = %d, q = %d\n", P, Q);
    printf("n = p x q = %llu, phi(n) = (p-1)(q-1) = %llu\n", (unsigned long long)n, (unsigned long long)phi);
    printf("public key  (e, n) = (%d, %llu)\n", E, (unsigned long long)n);
    printf("private key (d, n) = (%llu, %llu), check: e x d mod phi = %llu\n", (unsigned long long)d, (unsigned long long)n, (unsigned long long)(E * d % phi));

    const char *message = "HI!";
    size_t len = strlen(message);
    uint64_t cipher[8], plain[8];
    char back[8];
    printf("message \"%s\" as numbers:", message);
    for (size_t i = 0; i < len; i++) printf("%s%d", i ? " " : " ", (unsigned char)message[i]);
    printf("\nencrypted with (e, n):");
    for (size_t i = 0; i < len; i++) { cipher[i] = mod_pow((unsigned char)message[i], E, n); printf(" %llu", (unsigned long long)cipher[i]); }   /* (3) anyone can encrypt with the public key */
    printf("\ndecrypted with (d, n):");
    for (size_t i = 0; i < len; i++) { plain[i] = mod_pow(cipher[i], d, n); back[i] = (char)plain[i]; printf(" %llu", (unsigned long long)plain[i]); }   /* (4) only the holder of d can decrypt */
    back[len] = '\0';
    printf(" -> \"%s\"\n", back);

    const char *signed_text = "Pay Bob 10 dollars", *texts[2] = { "Pay Bob 10 dollars", "Pay Bob 99 dollars" };
    uint64_t signature = mod_pow(digest(signed_text, n), d, n);   /* (5) signing uses the private key; checking uses the public one */
    printf("signature on \"%s\": %llu\n", signed_text, (unsigned long long)signature);
    for (int i = 0; i < 2; i++) printf("verify \"%s\": %s\n", texts[i], mod_pow(signature, E, n) == digest(texts[i], n) ? "True" : "False");

    uint64_t f = 2, tries = 0;
    while (n % f) { tries++; f++; }                      /* (6) why real keys are 2048 bits or more: a small n is factored at once */
    printf("an attacker factors %llu = %llu x %llu after %llu trial divisions, and can then compute d\n", (unsigned long long)n, (unsigned long long)f, (unsigned long long)(n / f), (unsigned long long)(tries + 1));
    return 0;
}
