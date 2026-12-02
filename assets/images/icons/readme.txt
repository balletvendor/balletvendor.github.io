ホーム画面に追加したときのアイコン（このフォルダに、下のファイル名で PNG を置くだけで反映されます）

■ 用意する画像（すべて PNG・正方形）
  apple-touch-icon.png    180×180  … iPhone / iPad（Safari の「ホーム画面に追加」）※いちばん大事
  icon-192.png            192×192  … Android（Chrome）
  icon-512.png            512×512  … Android（Chrome）の起動画面など
  icon-maskable-512.png   512×512  … Android で丸・角丸などの形に切り抜かれる用
  favicon-32.png          32×32    … ブラウザのタブに出る小さいアイコン

■ 作るときの注意
  ・WebP ではなく PNG にしてください（iPhone はホーム画面アイコンに WebP を使えません）
  ・背景は透過にせず、色で塗りつぶしてください（iPhone は透過部分が黒くなります）
  ・角は丸めずに四角のまま（角丸は端末が自動で付けます）
  ・icon-maskable-512.png は、大事な絵柄を中央の約80%（直径410px程度の円）に収めてください
  ・1枚の 1024×1024 の原画から、上の各サイズに縮小して書き出すのがおすすめです

■ 名前
  ホーム画面のアイコンの下に出る名前は「BALLET VENDOR」
  （index.html の apple-mobile-web-app-title と、manifest.webmanifest の short_name で変更できます）

■ 反映の確認
  ・アイコンはサーバーに公開した状態（https の URL）で確認してください。
    index.html をダブルクリックで開いた状態（file://）では反映されません
  ・一度ホーム画面に追加した後に画像を差し替えた場合は、ホーム画面のアイコンを削除してから追加し直してください
