# 0006. Obecność i podział kosztu

Status: przyjęta (2026-12-06)

## Context
ADR 0005 ustala, że koszt treningu dzieli się na obecnych graczy. Trzeba było
ustalić, kto jest obecny i kto płaci.

## Decision
- Płacą tylko osoby z **listy głównej**, które były **obecne** na treningu.
  Dotyczy to też osób, które awansowały z rezerwy (ADR 0001).
- Osoby, które zostały na **liście rezerwowej**, nie płacą.
- **Goście** płacą tak samo jak inni gracze.
- Po treningu można **odhaczyć** osobę, która nie przyszła. Taka osoba nie płaci.
- Kwota na osobę jest liczona **na bieżąco**: `cost` / liczba osób na liście
  głównej bez odhaczonych nieobecnych.

## Consequences
- Zapis potrzebuje nowego pola, np. `absent boolean default false` w `signups`.
  Kolumny trzeba dodać w bazie (poza tym repo).
- Odhaczanie nieobecnych to akcja administratora (ADR 0002: po zamknięciu listę
  zmienia tylko administrator).
- Karta treningu może pokazywać kwotę na osobę, np. 100 zł / 12 = 8,33 zł.
  Zaokrąglanie (do grosza czy do złotówki w górę) nie jest jeszcze ustalone.
