/** 기록을 불러오는 동안 보이는 화면. 그림은 테마마다 CSS로 바꾼다. 금방 끝나면 깜빡이지 않게 조금 늦게 나타난다. */
export const Splash = () => <main className="splash loading" aria-busy="true"><div className="load" aria-hidden="true"><i /><i /></div><p role="status">불러오는 중</p></main>
