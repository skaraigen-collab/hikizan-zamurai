# ひきざんざむらい

CodePen の myEyPLp 書き出し版を移植。元の引き算・救済・音楽・演出・設定を維持。BOSSリンク・本棚を削除。

- GitHub Pages: main / (root)
- Firebase: learning-games-52903
- Firestore: users/{uid}/apps/hikizan-zamurai
- ゲストの記録は足し算と別の名前空間で保存。CodePenの既存記録はブラウザの別オリジンにあるため自動移行されない。
- 競合はバックアップを取ってクラウドを読み込み、未同期記録を勝手に統合しない。
- 外部の画像・音源URLは元のまま。実機の通信・再生は公開後に確認。
