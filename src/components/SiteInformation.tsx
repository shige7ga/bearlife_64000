export function SiteInformation() {
  return (
    <details className="mt-4 border-t border-sage/80 text-left text-ink">
      <summary className="min-h-11 cursor-pointer py-2.5 font-semibold text-forest underline-offset-4 hover:underline">
        このゲームについて・利用案内
      </summary>
      <div className="space-y-4 pb-2">
        <section>
          <h2 className="font-bold">このゲームについて</h2>
          <p>ニホンツキノワグマの一生をたどり、季節の暮らしや生態研究に触れる観察型ゲームです。</p>
        </section>
        <section>
          <h2 className="font-bold">免責事項</h2>
          <p>
            生態研究を参考にしたシミュレーションです。確率や栄養・健康の数値はゲーム上の仮定を含み、状況描写やセリフには創作が含まれます。実際のクマの行動、個体数、寿命などを正確に予測するものではありません。野生のクマに遭遇した際の安全対策を指導するものでもありません。
          </p>
        </section>
        <section>
          <h2 className="font-bold">プライバシーポリシー</h2>
          <p>
            このゲームではアカウント登録や個人情報の入力は不要です。ゲーム自体はアクセス解析やCookieを使用せず、人生の記録はブラウザ内で一時的に扱い、再読み込みすると失われます。
          </p>
          <p className="mt-2">
            ページや画像などは Cloudflare から配信されます。配信や安全性の確保のため、Cloudflare
            がアクセスに伴う通信情報を処理する場合があります。Cookieやログの取り扱いは配信側の設定によって異なります。出典などの外部リンクを開いた場合は、リンク先の方針が適用されます。
          </p>
          <p className="mt-2">
            <a
              className="text-forest underline underline-offset-4"
              href="https://www.cloudflare.com/ja-jp/privacypolicy/"
              target="_blank"
              rel="noreferrer"
            >
              Cloudflareのプライバシーポリシー（外部サイト）
            </a>
          </p>
        </section>
        <section>
          <h2 className="font-bold">画像・文章・素材の利用条件</h2>
          <p>
            このゲームの画像や文章の転載・改変などの利用条件は、開発者にご確認ください。外部の資料には各出典の利用条件が適用されます。
          </p>
        </section>
        <section>
          <h2 className="font-bold">研究・出典の取り扱い</h2>
          <p>
            ゲーム内の生態解説から研究や公的資料の出典を確認できます。確認された知見、研究上の推定、ゲーム上の仮定、創作を区別して掲載しています。
          </p>
        </section>
      </div>
    </details>
  )
}
