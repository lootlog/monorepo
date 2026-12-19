export interface MatchSummary {
  shop_id?: unknown;
  small_reward_tpl?: unknown;
  big_reward_tpl?: unknown;
  huge_reward_tpl?: unknown;
  opponent_prof?: unknown;
  opponent_icon?: unknown;
  opponent_lvl: number;
  opponent_oplvl: number;
  opponent_rating: number;
  status: number;
  placement_cur?: number;
  placement_max?: number;
  rating: number;
  result: number;
  rating_delta: number;
  points_gained?: number;
  difficulty_rank: number;
  daily_stage?: {
    id: number;
    points_cur: number;
    points_max: number;
    points_step: number;
    rewards_last: number;
    rewards_cur: number;
    rewards_max: number;
  };
}
