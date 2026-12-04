// SQL expression only; caller supplies a fixed SQL alias, never user input.
// D1 limits compound SELECT terms more strictly than desktop SQLite.
export function balanceSql(user){return '('+[
 `COALESCE((SELECT SUM(points) FROM bonus_claims WHERE user_id=${user}),0)`,
 `COALESCE((SELECT SUM(price) FROM market_sales WHERE seller_id=${user}),0)`,
 `-COALESCE((SELECT SUM(price) FROM market_sales WHERE buyer_id=${user}),0)`,
 `COALESCE((SELECT SUM(tc) FROM pass_rewards WHERE user_id=${user}),0)`,
 `-COALESCE((SELECT SUM(price) FROM workshop_sales WHERE buyer_id=${user}),0)`,
 `COALESCE((SELECT SUM(seller_tc) FROM workshop_sales WHERE seller_id=${user}),0)`,
 `COALESCE((SELECT SUM(platform_tc) FROM workshop_sales WHERE platform_id=${user}),0)`
 ].map((s,i)=>i&&!s.startsWith('-')?'+'+s:s).join('')+')'}
