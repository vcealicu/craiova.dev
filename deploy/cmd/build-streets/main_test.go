package main

import (
	"strings"
	"testing"
)

// Three streets that meet, one that goes nowhere, and a place. Nothing here is a real street.
const small = `{"elements":[
{"type":"way","id":1,"nodes":[1,2,3,4],"tags":{"highway":"primary","name":"Strada A"},"geometry":[{"lat":44.30,"lon":23.80},{"lat":44.30,"lon":23.801},{"lat":44.30,"lon":23.802},{"lat":44.30,"lon":23.804}]},
{"type":"way","id":2,"nodes":[3,5],"tags":{"highway":"residential"},"geometry":[{"lat":44.30,"lon":23.802},{"lat":44.301,"lon":23.802}]},
{"type":"way","id":3,"nodes":[5,6],"tags":{"highway":"pedestrian","name":"Strada A"},"geometry":[{"lat":44.301,"lon":23.802},{"lat":44.302,"lon":23.803}]},
{"type":"way","id":4,"nodes":[8,9],"tags":{"highway":"residential","name":"Insula"},"geometry":[{"lat":44.31,"lon":23.81},{"lat":44.311,"lon":23.81}]},
{"type":"node","id":7,"lat":44.3,"lon":23.8,"tags":{"tourism":"museum","name":"Muzeu"}},
{"type":"node","id":10,"lat":44.3,"lon":23.8,"tags":{"place":"suburb","name":"Cartier"}},
{"type":"node","id":11,"lat":45,"lon":23.8,"tags":{"tourism":"museum","name":"Departe"}}]}`

func TestConvert(t *testing.T) {
	o, err := convert([]byte(small), "2026-12-29")
	if err != nil {
		t.Fatal(err)
	}
	if len(o.Ways) != 3 || len(o.Names) != 1 || len(o.Places) != 1 || len(o.Areas) != 1 {
		t.Fatalf("%+v", o)
	}
	// the point on a straight line goes, the junction stays, and the streets share it
	if a, b := o.Ways[0], o.Ways[1]; len(a) != 5 || a[0] != 3 || a[3] != b[2] || b[1] != -1 {
		t.Errorf("%v %v", a, b)
	}
	if o.Ways[2][0] != 0 || o.Ways[2][1] != o.Ways[0][1] {
		t.Errorf("%v", o.Ways[2])
	}
	if !strings.Contains(o.js(), "OpenStreetMap") {
		t.Error("it has to say whose map it is")
	}
}

func TestConvertRefuses(t *testing.T) {
	for _, s := range []string{`{"elements":[]}`, `<html>busy</html>`, `{"remark":"runtime error: Query timed out","elements":[]}`} {
		if _, err := convert([]byte(s), ""); err == nil {
			t.Errorf("%s went through", s)
		}
	}
}
