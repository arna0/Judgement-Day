export const CUT_SHOTS=['wide_room','closeup_tape','closeup_hands','closeup_eye','insert_evidence','ptsd_flash'] as const;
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
 slideFrames:13,slideInvulnerableFrames:12,slideCooldownFrames:21,
 attackStartupFrames:1,attackActiveFrames:3,attackRecoveryFrames:5,
 lungeDistance:48,lungeAssistMin:45,lungeAssistMax:65,lungeAssistAngle:25,
 rangedTellFrames:19,meleeTellFrames:17,parryFreezeFrames:5,clashFreezeFrames:5,
 reboundFrames:6,reboundSpeed:4.35,
 takedownFrames:13,dominoStunFrames:90,throwWeaponStunFrames:150,
 rewindFrames:54,rewindSkipFrames:18,interactGlyphSize:11,interactGlyphRange:28,
});
export type PlayerMotionState='IDLE'|'RUN_START'|'RUN'|'SKID'|'ANTICIPATION'|'ASCENT'|'APEX'|'FALL'|'LAND'|'WALL_SLIDE'|'WALL_JUMP'|'SLIDE_DASH'|'ATTACK'|'RECOVERY'|'TAKEDOWN';
export type CombatAttackPhase='idle'|'startup'|'active'|'recovery';
export type CombatWeaponKind='pistol'|'shotgun'|'smg';
/** Fictional gameplay inventory; amounts are discrete game-resource units. */
export type CombatWeapon={kind:CombatWeaponKind;ammo:number;cooldown:number};
export type CombatBodyState='standing'|'airborne'|'prone'|'sliding'|'down';
export type CombatBodyMotion={state:CombatBodyState;vx:number;vy:number;age:number;dominoed:string[]};
