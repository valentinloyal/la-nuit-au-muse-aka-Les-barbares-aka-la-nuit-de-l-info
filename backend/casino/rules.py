import secrets
from collections.abc import Callable
from dataclasses import dataclass

from pydantic import ValidationError

from .models import (
    CoinOptions, DiceOptions, GameId, HandOptions, Input, Outcome, PlinkoOptions, RouletteOptions,
)

Draw = Callable[[int], int]
RED = frozenset((1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36))
HANDS = ("pierre", "feuille", "ciseaux")
SYMBOLS = ("étoile", "gemme", "cœur")
PLINKO = (8, 3, 1, 0, 0, 0, 1, 3, 8)
CRASH_TICK_MS = 40
TABLE_LIMIT_MS = 30 * 60 * 1000


class InvalidPlay(ValueError):
    pass


@dataclass(frozen=True)
class Game:
    name: str
    category: str
    description: str
    rules: str
    options: type[Input] = Input
    persistent: bool = False


GAMES: dict[GameId, Game] = {
    "dice": Game("Dice", "moderne", "Prédisez le résultat d’un tirage.",
                 "Tirage uniforme de 1 à 100. Strictement sous le seuil t : (t − 1) %. Au-dessus : (100 − t) %. Le retour brut gagnant est la mise × 98 divisée par le nombre de résultats gagnants, arrondie à l’entier inférieur.", DiceOptions),
    "coin-flip": Game("Coin Flip", "moderne", "Choisissez pile ou face.",
                      "Pile et face sont équiprobables (1/2). Retour brut de 2× si votre face sort.", CoinOptions),
    "plinko": Game("Plinko", "moderne", "Lâchez jusqu’à dix billes à travers huit rangées.",
                   "Huit déviations indépendantes et équiprobables. De gauche à droite, les probabilités en 256e sont 1, 8, 28, 56, 70, 56, 28, 8, 1. Retours bruts par bille : 8×, 3×, 1×, 0×, 0×, 0×, 1×, 3×, 8×. Les billes sont indépendantes.", PlinkoOptions),
    "crash": Game("Crash", "moderne", "Encaissez avant l’arrêt de la fusée.",
                  "Arrêt choisi uniformément parmi 401 valeurs de 1,00× à 5,00×. Un centième s’écoule en 40 ms. Il faut encaisser strictement avant l’arrêt. À m centièmes, la probabilité de dépasser m est (500 − m)/401. Retour brut arrondi à l’entier inférieur.", persistent=True),
    "slots": Game("Slots", "moderne", "Alignez les symboles des trois rouleaux.",
                  "Trois tirages indépendants et équiprobables parmi l’étoile, la gemme et le cœur."),
    "blackjack": Game("Blackjack", "classique", "Approchez 21 face au croupier.",
                      "Un paquet de 52 cartes tirées sans remise. Le croupier reste sur tout 17. Les as valent 1 ou 11. Blackjack naturel : probabilité initiale 32/663, retour 2,5× si le croupier n’en a pas. Autre victoire : 2×. Égalité : 1×. Retours arrondis à l’entier inférieur. Abandon par inactivité après 30 minutes. Actions : tirer ou rester. Une main atteignant 21 reste automatiquement.", persistent=True),
    "roulette": Game("Roulette", "classique", "Choisissez un numéro, une couleur ou une parité.",
                     "37 cases équiprobables, de 0 à 36. Plein : 1/37 avec retour 36×. Rouge, noir, pair ou impair : 18/37 avec retour 2×. Le zéro est vert et exclu des paris de parité.", RouletteOptions),
    "rock-paper-scissors": Game("Pierre, feuille, ciseaux", "moderne", "Défiez le musée avec l’un des trois choix.",
                                "Les trois choix du musée sont équiprobables. Pierre bat ciseaux, ciseaux bat feuille, feuille bat pierre. Victoire, égalité et défaite : 1/3 chacune. Retours bruts : 2×, 1× et 0×.", HandOptions),
    "craps": Game("Craps", "classique", "Jouez la ligne Pass avec deux dés.",
                  "Premier lancer : 7 ou 11 gagne (8/36), 2, 3 ou 12 perd (4/36). Sinon la somme devient le point. Répétez jusqu’à revoir le point (gain) ou obtenir 7 (perte). Probabilité totale de gain 244/495 et retour brut 2×. Abandon par inactivité après 30 minutes.", persistent=True),
}


def game_options(game: GameId, options: dict) -> dict:
    try:
        validated = GAMES[game].options.model_validate(options)
    except ValidationError:
        raise InvalidPlay("invalid_game_options") from None
    if isinstance(validated, RouletteOptions) and (validated.bet == "number") != (validated.number is not None):
        raise InvalidPlay("invalid_game_options")
    # The single-ball option must keep the original idempotency fingerprint.
    return validated.model_dump(exclude_none=True, exclude_defaults=isinstance(validated, PlinkoOptions))


def play(game: GameId, stake: int, options: dict, draw: Draw = secrets.randbelow) -> Outcome:
    if game == "dice":
        number = draw(100) + 1
        limit = options["threshold"]
        under = options["side"] == "under"
        winning = number < limit if under else number > limit
        odds = limit - 1 if under else 100 - limit
        return Outcome({"number": number}, stake * 98 // odds if winning else 0)
    if game == "coin-flip":
        side = ("pile", "face")[draw(2)]
        return Outcome({"side": side}, 2 * stake if side == options["side"] else 0)
    if game == "plinko":
        count = options.get("balls", 1)
        if stake % count:
            raise InvalidPlay("invalid_plinko_stake")
        per_ball = stake // count
        paths = [[draw(2) for _ in range(8)] for _ in range(count)]
        if count == 1:
            path = paths[0]
            pocket = sum(path)
            return Outcome({"path": path, "pocket": pocket}, stake * PLINKO[pocket])
        balls = []
        for path in paths:
            pocket = sum(path)
            balls.append({"path": path, "pocket": pocket, "payout": per_ball * PLINKO[pocket]})
        return Outcome({"balls": balls}, sum(ball["payout"] for ball in balls))
    if game == "slots":
        reels = [SYMBOLS[draw(3)] for _ in range(3)]
        return Outcome({"reels": reels}, stake * (5, 1, 0)[len(set(reels)) - 1])
    if game == "roulette":
        number = draw(37)
        bet = options["bet"]
        color = "green" if number == 0 else "red" if number in RED else "black"
        parity = "odd" if number % 2 else "even"
        winning = number == options.get("number") if bet == "number" else bet == color or (number != 0 and bet == parity)
        return Outcome({"number": number, "color": color}, stake * (36 if bet == "number" else 2) if winning else 0)
    if game == "rock-paper-scissors":
        player = options["choice"]
        opponent = HANDS[draw(3)]
        difference = (HANDS.index(player) - HANDS.index(opponent)) % 3
        return Outcome({"player": player, "opponent": opponent}, stake * (1, 2, 0)[difference])
    if game == "crash":
        crash = draw(401) + 100
        return Outcome({"multiplier": 100}, private={"crash": crash}, status="RUNNING",
                       duration_ms=(crash - 100) * CRASH_TICK_MS)
    if game == "blackjack":
        deck = [f"{rank}{suit}" for suit in "SHDC" for rank in ("A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K")]
        player = [deck.pop(draw(len(deck))) for _ in range(2)]
        dealer = [deck.pop(draw(len(deck))) for _ in range(2)]
        player_natural, dealer_natural = total(player) == 21, total(dealer) == 21
        if player_natural or dealer_natural:
            payout = stake if player_natural and dealer_natural else stake * 5 // 2 if player_natural else 0
            return blackjack_result(player, dealer, payout)
        return ongoing_blackjack(player, dealer, deck)
    if game == "craps":
        return craps(stake, None, draw)
    raise InvalidPlay("unknown_game")


def total(cards: list[str]) -> int:
    ranks = [card[:-1] for card in cards]
    value = sum(1 if rank == "A" else 10 if rank in ("J", "Q", "K") else int(rank) for rank in ranks)
    return value + 10 if "A" in ranks and value <= 11 else value


def blackjack_result(player: list[str], dealer: list[str], payout: int) -> Outcome:
    return Outcome({"player": player, "dealer": dealer, "player_total": total(player), "dealer_total": total(dealer)}, payout)


def ongoing_blackjack(player: list[str], dealer: list[str], deck: list[str]) -> Outcome:
    return Outcome({"player": player, "dealer": dealer[:1], "player_total": total(player)},
                   private={"dealer": dealer, "deck": deck}, status="RUNNING", duration_ms=TABLE_LIMIT_MS)


def craps(stake: int, point: int | None, draw: Draw) -> Outcome:
    dice = [draw(6) + 1, draw(6) + 1]
    rolled = sum(dice)
    result = {"dice": dice, "total": rolled, "point": point}
    if point is None:
        if rolled in (7, 11):
            return Outcome(result, stake * 2)
        if rolled in (2, 3, 12):
            return Outcome(result)
        return Outcome({**result, "point": rolled}, status="RUNNING", duration_ms=TABLE_LIMIT_MS)
    if rolled in (point, 7):
        return Outcome(result, stake * 2 if rolled == point else 0)
    return Outcome(result, status="RUNNING", duration_ms=TABLE_LIMIT_MS)


def multiplier(elapsed_ms: int) -> int:
    return 100 + max(elapsed_ms, 0) // CRASH_TICK_MS


def act(game: GameId, stake: int, result: dict, private: dict,
        action: str, elapsed_ms: int, draw: Draw = secrets.randbelow) -> Outcome:
    if game == "crash" and action == "cashout":
        value = multiplier(elapsed_ms)
        return Outcome({"multiplier": value, "cashed_out": True}, stake * value // 100)
    if game == "craps" and action == "roll":
        return craps(stake, result["point"], draw)
    if game == "blackjack" and action in ("hit", "stand"):
        player, dealer, deck = result["player"][:], private["dealer"][:], private["deck"][:]
        if action == "hit":
            player.append(deck.pop(draw(len(deck))))
            if total(player) < 21:
                return ongoing_blackjack(player, dealer, deck)
        if total(player) > 21:
            return blackjack_result(player, dealer, 0)
        while total(dealer) < 17:
            dealer.append(deck.pop(draw(len(deck))))
        player_score, dealer_score = total(player), total(dealer)
        payout = stake * 2 if dealer_score > 21 or player_score > dealer_score else stake if player_score == dealer_score else 0
        return blackjack_result(player, dealer, payout)
    raise InvalidPlay("invalid_game_action")


def expire(game: GameId, result: dict, private: dict) -> Outcome:
    if game == "crash":
        return Outcome({"multiplier": private["crash"], "cashed_out": False})
    return Outcome(result, status="EXPIRED")
