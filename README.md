# BEAT LAB　試し打ちで強弱を学ぶ双腕ドラム演奏

2台のPandaが、反発の異なる4枚のパッドを左右で分担するMuJoCo上の実験。自作曲は42打で、うち5組は左右同時打ち。各パッドを4回ずつ試し打ちしたあと、打点ごとの目標時刻と力積をもとに動作を計画する。動画で聞こえる4声の打音は、打面への接触時刻と力積から合成した。

## GitHubから取得した場合

このブランチは提出用のソース・測定ログのみを収録しています。GitHubの「Download ZIP」またはcloneで取得した場合は、物理演算や動画再撮影の前に `python setup_assets.py` を一度実行し、固定リビジョンのPandaモデルを取得してください。保存済みログの検算 `python audit.py` だけならモデル取得は不要です。別配布の提出ZIPにはPandaモデルを同梱済みです。

## 再現手順

動作確認はWindows、Python 3.12、Git、OpenGLが使える環境。コマンドはこのREADMEのあるフォルダーで実行する。動画の再編集にはWindowsの游ゴシック、Arial Black、Consolasなどを使用する。物理実験と数値の集計にはフォントは不要。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe audit.py
.\.venv\Scripts\python.exe performance.py --train --demo demo.json --evaluate holdout.json
.\.venv\Scripts\python.exe audit.py --replay
.\.venv\Scripts\python.exe record.py
.\.venv\Scripts\python.exe film.py --output BEAT-LAB.mp4
```

- 保存済みのログだけで検算する場合は最初の3行まで。再学習は同梱のモデル・指令・評価ログを上書きするため、原本を残す場合はコピーで実行する。
- `setup_assets.py` はモデルがない場合にのみ必要。Gitで下記のロボットモデルを `vendor/` に取得する。取得済みなら `performance.py`、`audit.py --replay`、`record.py` にそれぞれ `--panda-dir` で `panda.xml` のあるフォルダーを指定してもよい。
- 動画を作らない場合は `audit.py --replay` まで。再学習を省いて同梱の指令を使う場合は `performance.py` の行を飛ばせる。再撮影では `recording/` に関節姿勢、接触力の時系列、打撃ごとの記録とフレームを生成する。
- `audit.py` は提出版の固定条件に対する検査。各打のログから再集計し、学習と評価のデータ分離や譜面と指令の対応を確認する。`--replay` は撮影用の試し打ちと3方式の物理演算も再実行し、保存済みログと比較する。環境差によって浮動小数点の末尾が変わる場合がある。

## 接触制御と学習

- `drums.py` が左右のアームと、ばねとダンパーで支持した打面を構築する。マレットは手先に固定。減衰付き最小二乗法で先端の目標姿勢を解き、三次エルミート補間と速度のフィードフォワードで関節を制御する。同じ腕の打撃間隔は0.65秒以上。
- `performance.py` が譜面、試し打ち、学習、指令生成、評価を担当する。指令の強さは0〜1。各打面の0.18、0.44、0.71、0.91で力積と接触時刻のずれを観測する。学習時には別の5段階でも測定し、区分線形補間からのずれを打面別のリッジ回帰で学ぶ。試し打ち点では補正をゼロにする。観測範囲の外側は端の区間で外挿する。
- 本番は強さの候補191通りから目標に近い予測力積を選び、接触の遅れを見込んで指令時刻を決める。未知の打面のばね定数・減衰・質量はシミュレータにだけ与える。演奏の途中で再学習はしない。
- `record.py` は指令を物理演算にかけ、姿勢と接触を記録する。`sound.py` は打面ごとに異なる音を合成し、`film.py` は字幕・譜面・比較図と合わせて等速の動画を作る。`film_stats.json` は日本語の字幕。比較図の数値は評価ログから再計算する。

## 結果と限界

学習は10セット（乱数シード3801〜3810）。評価用5セット（5903、5909、5923、5939、5953）で同じ曲を3方式で演奏した。撮影用の1セット（7201）は集計に含めていない。

| 方法 | 力積の平均絶対誤差 (N·s) | 接触時刻の平均絶対誤差 (ms) | 未検出 |
| --- | ---: | ---: | ---: |
| 事前平均のみ | 0.5674 | 0.00 | 0 / 210 |
| 試し打ちと線形補間 | 0.0573 | 0.06 | 0 / 210 |
| 試し打ちと学習補正 | 0.0560 | 0.00 | 0 / 210 |

試し打ちによる校正の効果が大きい。学習補正を加えたときの誤差は線形補間より平均で約2.2%小さく、5セット中3セットで改善した。時刻については事前平均方式に対する改善は見られなかった。

指令時刻の105 ms前から250 ms後までの法線接触力を2 ms刻みで積分して力積とした。0.15 N以上の最初の接触を打撃時刻と定義し、未検出は別に数える。0.00 msは計算刻み内での一致。未検出の集計だけでは意図しない二度打ちの有無は判定できない。実機のセンサー誤差、通信遅延、マレットの滑り、音響や演奏の聴感は評価していない。

`learned-model.json` は学習済みの係数と目標範囲。`demo.json` は撮影用の譜面と指令、`demo-measurements.json` はその試し打ちと全方式の測定値。`holdout.json` は評価用の譜面、指令、打撃ごとの測定結果と集計を含む。データのpad番号は0〜3、動画上の番号は1〜4。

## 使用モデル

[Google DeepMind MuJoCo Menagerie / Franka Emika Panda](https://github.com/google-deepmind/mujoco_menagerie/tree/526cc497b73413ecd990200b926be9357c6e6b26/franka_emika_panda) を利用。提出ZIPには必要なXMLと参照メッシュを同梱する。ソースのみの場合は指定リビジョンを取得する。モデルのライセンスは同梱のLICENSEを参照。双腕の配置、打面、マレット、演奏制御、学習、楽譜、打音合成、映像編集は本課題用に制作した。

## 提出ZIPからの最短再現

この配布ZIPでは、上記の固定リビジョンから Panda の `panda.xml` と参照メッシュを `vendor/franka_emika_panda/` に同梱しています。原本のライセンスは同ディレクトリの `LICENSE` と `UPSTREAM.md` を参照してください。Gitによるモデル取得は不要です。Python 3.12、MuJoCo 3.3.7、NumPy 2.5.5を使用します。

数値再現のみ（Linux、描画なし）:

```sh
python -m venv .venv
.venv/bin/python -m pip install -r requirements-cpu.txt
.venv/bin/python audit.py
MUJOCO_GL=disable .venv/bin/python audit.py --replay
MUJOCO_GL=disable .venv/bin/python contact_audit.py --output contact-replay.json
MUJOCO_GL=disable .venv/bin/python saturation_audit.py --output saturation-replay.json
```

Windowsでは `.venv/bin/python` の代わりに `.\.venv\Scripts\python.exe` を使います。物理演算だけなら描画用ライブラリの追加構成は不要です。各監査スクリプトの実行は同梱のJSONを変更しません。

### 追加検証（シミュレーション）

- `contact-audit.json`: 評価用の5セットを全3方式で再演奏。0.15 N以上の接触を2 ms刻みで追跡し、10 ms以下の無接触区間は同じ接触にまとめた。この定義では、各方式とも予定210打が検出され、打撃窓内・窓外の余分な接触はともに0回。左右同時打ち25組は最初の接触が全て同じステップだった。より短い離脱や実機の音響上の二度打ちは判定できない。
- `saturation-audit.json`: 同じ5セット×4打面で、固定初期姿勢から単打を0.91 / 0.95 / 0.99各20件。平均力積は順に4.08354 / 4.21930 / 4.35383 N·s。0.91より弱くなった打面は0件。各水準の最大ピーク力は126.87 / 130.70 / 134.51 N。これは単打に限る結果で、飽和しないことや実機で許容される力を示すものではない。
- 0.95 / 0.99での平均絶対誤差は、試し打ちからの線形外挿が0.00494 / 0.00890 N·s、学習補正ありでは0.00417 / 0.00452 N·s。これは補正前後の生の予測比較で、演奏全体の性能とは別。
