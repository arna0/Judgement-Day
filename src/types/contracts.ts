export const CUT_SHOTS=['wide_room','closeup_tape','closeup_hands','closeup_eye','insert_evidence','ptsd_flash','ots_doctor','ots_marat','desk_confrontation','window_reflection'] as const;
export const CUT_ACTIONS=['lean_forward','slam_table','rub_temple','look_away','remove_glasses','flip_page','lean_back','write_note','head_down','scanner_fault','adjust_glasses','close_folder','press_stop','look_at_folder'] as const;
export type CutShot=typeof CUT_SHOTS[number];
export type CutAction=typeof CUT_ACTIONS[number];
export type CutFlash='fire'|'backpack'|'negative';
export type CutDirection={shot:CutShot;action?:CutAction;flash?:CutFlash;letterbox?:boolean};
export type DroneAlert='patrol'|'suspicious'|'alert'|'disabled';
export type DroneDisable='blade'|'emp'|'panel'|'deflect'|'pulse';
export type DroneVisual={id:string;x:number;y:number;facing:-1|1;alert:DroneAlert;laserTicks:number;targetX:number;targetY:number;disabled?:DroneDisable;age:number};
export type SecurityPanelVisual={x:number;y:number;progress:number;disabled:boolean};

/** Expanded Act I only: shared gameplay/render timing on the fixed 60 Hz grid.
 * Scene/portrait contracts above deliberately stay unchanged. */
export const DEEP_COMBAT_TUNING=Object.freeze({
 frameMs:1000/60,coyoteFrames:5,jumpBufferFrames:7,runStartFrames:4,skidFrames:5,
 slideFrames:13,slideInvulnerableFrames:8,slideCooldownFrames:32,
 attackStartupFrames:6,attackActiveFrames:6,attackRecoveryFrames:9,
 lungeDistance:12,lungeAssistMin:8,lungeAssistMax:35,lungeAssistAngle:20,
 rangedTellFrames:16,meleeTellFrames:14,parryFreezeFrames:5,clashFreezeFrames:5,
 reboundFrames:7,reboundSpeed:4.5,
 takedownFrames:11,dominoStunFrames:90,throwWeaponStunFrames:150,
 flowWindowFrames:180,flowChronoRefill:28,
 parrySlowFrames:18,parrySlowScale:0.25,absoluteParryThreshold:5,absoluteParryFrames:1200,
 rewindFrames:44,rewindFastFrames:16,rewindSkipFrames:10,interactGlyphSize:11,interactGlyphRange:28,
});
export type PlayerMotionState='IDLE'|'RUN_START'|'RUN'|'SKID'|'ANTICIPATION'|'ASCENT'|'APEX'|'FALL'|'LAND'|'WALL_SLIDE'|'WALL_JUMP'|'SLIDE_DASH'|'ATTACK'|'RECOVERY'|'TAKEDOWN';
export type CombatAttackPhase='idle'|'startup'|'active'|'recovery';
export type CombatWeaponKind='pistol'|'shotgun'|'smg';
/** Fictional gameplay inventory; amounts are discrete game-resource units. */
export type CombatWeapon={kind:CombatWeaponKind;ammo:number;cooldown:number};
export type CombatBodyState='standing'|'airborne'|'prone'|'sliding'|'down';
export type CombatBodyMotion={state:CombatBodyState;vx:number;vy:number;age:number;dominoed:string[]};
