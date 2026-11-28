package quantstream

import (
	"math"
	"sync"
	"testing"
)

func TestRingAggregatorVWAPAndConcurrency(t *testing.T) {
	agg, err := NewRingAggregator(4)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	ticks := []Tick{
		{Symbol: "BTC-PERP", Price: 94000, Size: 1.0, Timestamp: 1},
		{Symbol: "BTC-PERP", Price: 95000, Size: 3.0, Timestamp: 2},
	}
	for _, tk := range ticks {
		if err := agg.Ingest(tk); err != nil {
			t.Fatalf("ingest failed: %v", err)
		}
	}

	snap := agg.ComputeSnapshot("BTC-PERP")
	expectedVWAP := (94000*1.0 + 95000*3.0) / 4.0 // 94750
	if math.Abs(snap.VWAP-expectedVWAP) > 1e-6 {
		t.Fatalf("got VWAP %f, want %f", snap.VWAP, expectedVWAP)
	}
	if snap.High != 95000 || snap.Low != 94000 || snap.LastPrice != 95000 {
		t.Fatalf("unexpected bounds: %+v", snap)
	}

	// Concurrent writer/reader race-detector stress test (`go test -race`)
	var wg sync.WaitGroup
	for w := 0; w < 8; w++ {
		wg.Add(1)
		go func(offset float64) {
			defer wg.Done()
			for i := 0; i < 100; i++ {
				_ = agg.Ingest(Tick{Symbol: "BTC-PERP", Price: 94000 + offset, Size: 0.5, Timestamp: int64(i)})
				_ = agg.ComputeSnapshot("BTC-PERP")
			}
		}(float64(w * 10))
	}
	wg.Wait()
}
