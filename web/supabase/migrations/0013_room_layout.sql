-- Visual floor-plan layout for rooms: which floor/building a room is on,
-- and its box position/size on that floor's canvas. Positions are plain
-- pixel coordinates against a fixed-size canvas (see CANVAS_WIDTH/HEIGHT in
-- components/rooms/room-floor-plan.tsx) — simplest thing that supports
-- drag + resize + print, no separate "floors" table since a floor is just
-- a free-text label shared by however many rooms are on it.
alter table rooms
  add column floor_label text not null default 'Main floor',
  add column pos_x int not null default 0,
  add column pos_y int not null default 0,
  add column width int not null default 160,
  add column height int not null default 110;
