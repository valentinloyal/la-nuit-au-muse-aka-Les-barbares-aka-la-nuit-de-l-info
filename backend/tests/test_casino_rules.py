import pytest

from casino.rules import (
    GAMES, InvalidPlay, act, expire, game_options, multiplier, play, total,
)


def draws(*values):
    choices = iter(values)

    def draw(bound):
        result = next(choices)
        assert 0 <= result < bound
        return result

    return draw


@pytest.mark.parametrize(("game", "options", "random", "payout", "result"), [
    ("dice", {"threshold": 51, "side": "under"}, (49,), 19, {"number": 50}),
    ("dice", {"threshold": 51, "side": "under"}, (50,), 0, {"number": 51}),
    ("dice", {"threshold": 51, "side": "over"}, (51,), 20, {"number": 52}),
    ("coin-flip", {"side": "face"}, (1,), 20, {"side": "face"}),
    ("coin-flip", {"side": "pile"}, (1,), 0, {"side": "face"}),
    ("plinko", {}, (0,) * 8, 80, {"pocket": 0}),
    ("plinko", {}, (1, 0) * 4, 0, {"pocket": 4}),
    ("slots", {}, (2, 2, 2), 50, {"reels": ["cœur"] * 3}),
    ("slots", {}, (0, 0, 1), 10, {"reels": ["étoile", "étoile", "gemme"]}),
    ("slots", {}, (0, 1, 2), 0, {"reels": ["étoile", "gemme", "cœur"]}),
    ("roulette", {"bet": "number", "number": 0}, (0,), 360, {"number": 0, "color": "green"}),
    ("roulette", {"bet": "even"}, (0,), 0, {"number": 0, "color": "green"}),
    ("roulette", {"bet": "red"}, (3,), 20, {"number": 3, "color": "red"}),
    ("roulette", {"bet": "black"}, (2,), 20, {"number": 2, "color": "black"}),
    ("roulette", {"bet": "odd"}, (7,), 20, {"number": 7, "color": "red"}),
    ("roulette", {"bet": "even"}, (8,), 20, {"number": 8, "color": "black"}),
    ("rock-paper-scissors", {"choice": "pierre"}, (2,), 20, {"opponent": "ciseaux"}),
    ("rock-paper-scissors", {"choice": "pierre"}, (0,), 10, {"opponent": "pierre"}),
    ("rock-paper-scissors", {"choice": "pierre"}, (1,), 0, {"opponent": "feuille"}),
])
def test_instant_rules(game, options, random, payout, result):
    outcome = play(game, 10, game_options(game, options), draws(*random))
    assert outcome.status == "COMPLETED"
    assert outcome.payout == payout
    assert outcome.private == {}
    assert result.items() <= outcome.result.items()


@pytest.mark.parametrize(("game", "options"), [
    ("dice", {"threshold": 1, "side": "over"}),
    ("dice", {"threshold": True, "side": "under"}),
    ("coin-flip", {"side": "edge"}),
    ("plinko", {"path": [1]}),
    ("crash", {"multiplier": 120}),
    ("roulette", {"bet": "odd", "number": 3}),
    ("roulette", {"bet": "number"}),
    ("rock-paper-scissors", {"choice": "tirer"}),
])
def test_options_reject_changes_to_game_rules(game, options):
    with pytest.raises(InvalidPlay, match="invalid_game_options"):
        game_options(game, options)


def test_crash_hides_the_stop_and_calculates_cashout():
    round_ = play("crash", 11, {}, draws(167))
    assert round_.result == {"multiplier": 100}
    assert round_.private == {"crash": 267}
    assert round_.duration_ms == 6_680
    assert multiplier(-1) == 100
    assert multiplier(6_679) == 266
    cashout = act("crash", 11, round_.result, round_.private, "cashout", 6_679)
    assert cashout.result == {"multiplier": 266, "cashed_out": True}
    assert cashout.payout == 29
    assert expire("crash", round_.result, round_.private).result == {"multiplier": 267, "cashed_out": False}
    with pytest.raises(InvalidPlay, match="invalid_game_action"):
        act("crash", 11, round_.result, round_.private, "roll", 1_000)


def test_blackjack_aces_and_hidden_deck():
    assert total(["AS", "AH", "9C"]) == 21
    assert total(["AS", "KD", "QC", "2S"]) == 23
    started = play("blackjack", 4, {}, draws(0, 0, 0, 0))
    assert started.status == "RUNNING"
    assert started.result == {"player": ["AS", "2S"], "dealer": ["3S"], "player_total": 13}
    assert len(started.private["deck"]) == 48
    assert len(started.private["dealer"]) == 2
    dealt = act("blackjack", 4, started.result, started.private, "hit", 5, draws(0))
    assert dealt.status == "RUNNING"
    assert dealt.result["player_total"] == 18
    final = act("blackjack", 4, dealt.result, dealt.private, "stand", 10, draws(0, 0))
    assert final.result["dealer_total"] == 20
    assert final.payout == 0
    assert final.private == {}
    assert expire("blackjack", started.result, started.private).status == "EXPIRED"


@pytest.mark.parametrize(("draw", "payout"), [
    ((0, 8, 0, 0), 12),
    ((0, 8, 11, 19), 5),
    ((1, 1, 0, 6), 0),
])
def test_blackjack_naturals(draw, payout):
    round_ = play("blackjack", 5, {}, draws(*draw))
    assert round_.status == "COMPLETED"
    assert round_.payout == payout


@pytest.mark.parametrize(("player", "dealer", "deck", "action", "payout"), [
    (["9H", "QC"], ["9D", "8D"], ["KC"], "hit", 0),
    (["9H", "QC"], ["9D", "8D"], [], "stand", 20),
    (["9H", "QC"], ["9D", "KD"], [], "stand", 10),
    (["9H", "QC"], ["9D", "7D"], ["KC"], "stand", 20),
    (["9H", "6C"], ["9D", "7D"], ["6D", "3D"], "hit", 20),
])
def test_blackjack_actions(player, dealer, deck, action, payout):
    result = act("blackjack", 10, {"player": player}, {"dealer": dealer, "deck": deck}, action, 10, lambda bound: 0)
    assert result.status == "COMPLETED"
    assert result.payout == payout


def test_craps_pass_line():
    assert play("craps", 10, {}, draws(5, 0)).payout == 20
    assert play("craps", 10, {}, draws(0, 0)).payout == 0
    started = play("craps", 10, {}, draws(1, 1))
    assert started.status == "RUNNING"
    assert started.result == {"dice": [2, 2], "total": 4, "point": 4}
    rolling = act("craps", 10, started.result, {}, "roll", 1, draws(2, 2))
    assert rolling.status == "RUNNING"
    assert rolling.result["point"] == 4
    assert act("craps", 10, started.result, {}, "roll", 1, draws(0, 2)).payout == 20
    assert act("craps", 10, started.result, {}, "roll", 1, draws(0, 5)).payout == 0
    assert len(GAMES) == 9


@pytest.mark.parametrize("count", [0, 11, 2.5, True, "2"])
def test_plinko_validates_the_number_of_balls(count):
    with pytest.raises(InvalidPlay, match="invalid_game_options"):
        game_options("plinko", {"balls": count})


def test_plinko_rolls_each_ball_independently():
    options = game_options("plinko", {"balls": 3})
    result = play("plinko", 15, options, draws(*([0] * 8 + [1, 0] * 4 + [1] * 8)))
    assert result.payout == 80
    assert [ball["pocket"] for ball in result.result["balls"]] == [0, 4, 8]
    assert [ball["payout"] for ball in result.result["balls"]] == [40, 0, 40]
    assert game_options("plinko", {"balls": 1}) == game_options("plinko", {}) == {}
    with pytest.raises(InvalidPlay, match="invalid_plinko_stake"):
        play("plinko", 10, options)
