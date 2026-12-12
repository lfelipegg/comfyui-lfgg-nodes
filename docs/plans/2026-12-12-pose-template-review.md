# Pose Studio mannequin review

The [implementation record](2026-12-12-pose-template-library.md#implementation-record) covers the editor and package checks.
Each row summarizes four views of an original arrangement on the neutral rig.
The [template probe](../../tests/feasibility/pose_studio/README.md#template-library) uses the standing fixture and Fit to floor for full poses.
The views face front, side and rear, then use the gallery angle. Partial views frame the selected joints.

Overlap is the lowest silhouette intersection over union. RGB is the highest normalized mean absolute color error.
All four views must exceed 0.975 overlap and stay below 0.01 error. Five and six figures use 768 px square views. Others use 512 px.
All comparisons passed, including the vertex check at an absolute tolerance of 0.0000003 m.

The support column follows role order. F1 means the first figure. Gaps show the review warnings in centimeters, including residuals to automatic sole targets.
A dash means no warning in this fixture. It does not certify physical balance or exact contact on arbitrary builds.
Chairs and props are implied. The gallery and the test images use only the pack rig.

## Solo

| Intent | Style | Support | Overlap | RGB | Gaps |
| --- | --- | --- | ---: | ---: | --- |
| Tie a shoelace | Everyday | Knee | 0.9960 | 0.00117 | F1 left sole 0.6 cm |
| Chin in palm | Portrait | Feet | 0.9941 | 0.00108 | — |
| Runway pivot | Fashion | Feet | 0.9939 | 0.00116 | — |
| Sprint start | Action | Feet | 0.9948 | 0.00125 | — |
| Split leap | Dance | Airborne | 0.9921 | 0.00109 | — |
| Crow balance | Yoga | Palms | 0.9962 | 0.00121 | — |
| Reclining spinal twist | Floor | Back | 0.9922 | 0.00103 | F1 shoulders 1.1 cm |
| Step over a puddle | Everyday | Feet | 0.9921 | 0.00110 | — |
| Check a wristwatch | Everyday | Feet | 0.9938 | 0.00107 | — |
| Pull on a sleeve | Everyday | Feet | 0.9929 | 0.00106 | — |
| Look back mid-stride | Everyday | Feet | 0.9929 | 0.00112 | — |
| Stretch after waking | Everyday | Feet | 0.9912 | 0.00111 | — |
| Reach to a low shelf | Everyday | Feet | 0.9930 | 0.00111 | — |
| Listen around a corner | Everyday | Wall | 0.9935 | 0.00106 | — |
| Hands behind the head | Portrait | Feet | 0.9925 | 0.00116 | — |
| Crossed arms with a shoulder drop | Portrait | Feet | 0.9937 | 0.00109 | — |
| Fingertips at the temple | Portrait | Feet | 0.9924 | 0.00115 | — |
| Frame the face with both hands | Portrait | Feet | 0.9933 | 0.00110 | — |
| Clasped hands at the collarbone | Portrait | Feet | 0.9940 | 0.00109 | — |
| Seated forward lean | Portrait | Chair | 0.9951 | 0.00118 | F1 left sole 0.9 cm |
| One elbow cradled | Portrait | Feet | 0.9939 | 0.00110 | — |
| Cross-step with hand at waist | Fashion | Feet | 0.9940 | 0.00112 | — |
| Asymmetric hip shift | Fashion | Feet | 0.9933 | 0.00111 | F1 right sole 0.5 cm |
| Look over a raised shoulder | Fashion | Feet | 0.9930 | 0.00111 | — |
| Long diagonal with a pointed toe | Fashion | Feet | 0.9918 | 0.00116 | — |
| Bent wrist above the brow | Fashion | Feet | 0.9923 | 0.00111 | — |
| S-curve with hands behind the back | Fashion | Feet | 0.9935 | 0.00112 | — |
| Seated ankle cross | Fashion | Chair | 0.9947 | 0.00111 | — |
| Hard stop | Action | Feet | 0.9938 | 0.00110 | — |
| Running high knee | Action | Feet | 0.9939 | 0.00113 | — |
| Dive for a catch | Action | Airborne | 0.9917 | 0.00107 | — |
| Two-handed overhead throw | Action | Feet | 0.9934 | 0.00109 | — |
| Sideways dodge | Action | Feet | 0.9939 | 0.00116 | — |
| Low landing on one hand | Action | Palm | 0.9952 | 0.00114 | F1 left palm 2.0 cm |
| Climb onto a ledge | Action | Wall | 0.9925 | 0.00108 | — |
| Arabesque | Dance | Feet | 0.9913 | 0.00105 | — |
| Spiral on tiptoe | Dance | Feet | 0.9920 | 0.00106 | — |
| Low sweeping turn | Dance | Feet | 0.9926 | 0.00110 | — |
| Deep side bend | Dance | Feet | 0.9916 | 0.00112 | — |
| Open-chest arch | Dance | Feet | 0.9933 | 0.00112 | F1 left sole 1.7 cm |
| High kick with counterreach | Dance | Feet | 0.9916 | 0.00108 | — |
| Fold into a lunge | Dance | Feet | 0.9942 | 0.00110 | — |
| Half moon balance | Yoga | Feet | 0.9916 | 0.00115 | — |
| Twisted low lunge | Yoga | Knee | 0.9943 | 0.00123 | F1 right knee 1.1 cm |
| Tree with arms overhead | Yoga | Feet | 0.9925 | 0.00111 | — |
| Triangle | Yoga | Feet | 0.9930 | 0.00111 | — |
| Boat | Yoga | Seat | 0.9948 | 0.00113 | — |
| Three-legged downward dog | Yoga | Palms | 0.9925 | 0.00109 | — |
| Bridge | Yoga | Shoulders | 0.9961 | 0.00113 | F1 left sole 0.5 cm, F1 right sole 0.5 cm, F1 shoulders 1.5 cm |
| Cross-legged forward fold | Floor | Seat | 0.9964 | 0.00117 | — |
| Side lounge on one elbow | Floor | Side | 0.9947 | 0.00114 | F1 left knee 2.8 cm |
| Prone reading | Floor | Belly | 0.9950 | 0.00119 | — |
| Kneeling reach behind | Floor | Knees | 0.9938 | 0.00117 | — |
| Seated knees to chest | Floor | Seat | 0.9968 | 0.00120 | F1 left sole 0.5 cm, F1 seat 1.7 cm |
| Opposite arm and leg balance | Floor | Knee | 0.9928 | 0.00111 | — |
| Supine with one knee drawn in | Floor | Back | 0.9945 | 0.00120 | — |
| Pull off a boot | Everyday | Chair | 0.9950 | 0.00114 | — |
| Tuck a phone to one ear | Everyday | Feet | 0.9924 | 0.00108 | — |
| Balance with shopping bags | Everyday | Feet | 0.9930 | 0.00112 | — |
| Wring out a towel | Everyday | Feet | 0.9941 | 0.00108 | — |
| Tuck a shirt into jeans | Everyday | Feet | 0.9936 | 0.00113 | — |
| Crouch to pick up keys | Everyday | Feet | 0.9961 | 0.00120 | F1 left sole 0.7 cm, F1 right sole 0.7 cm |
| Swing a backpack on | Everyday | Feet | 0.9932 | 0.00114 | — |
| Hail a ride | Everyday | Feet | 0.9928 | 0.00111 | — |
| Hand behind neck | Portrait | Feet | 0.9927 | 0.00111 | — |
| Peeking through fingers | Portrait | Feet | 0.9936 | 0.00113 | — |
| Head resting on folded arms | Portrait | Chair | 0.9970 | 0.00114 | — |
| Laugh with hand over mouth | Portrait | Feet | 0.9925 | 0.00109 | — |
| Hands tucked under chin | Portrait | Chair | 0.9955 | 0.00111 | — |
| Kneeling profile with clasped hands | Portrait | Knees | 0.9955 | 0.00113 | — |
| Hug one knee on a stool | Portrait | Chair | 0.9959 | 0.00112 | — |
| Lean on a windowsill | Portrait | Wall | 0.9940 | 0.00109 | — |
| Two hands in jacket pockets | Fashion | Feet | 0.9937 | 0.00110 | — |
| Heel raised against a wall | Fashion | Wall | 0.9932 | 0.00113 | — |
| Adjust a cuff mid-stride | Fashion | Feet | 0.9943 | 0.00108 | — |
| Hold a hat brim in the wind | Fashion | Feet | 0.9931 | 0.00113 | — |
| Floor-length skirt sweep | Fashion | Feet | 0.9931 | 0.00114 | — |
| Arch over a chair back | Fashion | Chair | 0.9941 | 0.00107 | — |
| Knee turned in with raised elbows | Fashion | Feet | 0.9927 | 0.00109 | — |
| Hands gathering hair high | Fashion | Feet | 0.9921 | 0.00112 | — |
| Vault with both hands | Action | Palms | 0.9948 | 0.00115 | — |
| Tuck jump | Action | Airborne | 0.9954 | 0.00123 | — |
| Slide onto one hip | Action | Side | 0.9954 | 0.00119 | — |
| Freestyle stroke with head turned | Action | Airborne | 0.9931 | 0.00104 | — |
| Brace against the wind | Action | Feet | 0.9939 | 0.00111 | — |
| Goalkeeper low save | Action | Airborne | 0.9913 | 0.00106 | — |
| Skater crossover | Action | Feet | 0.9924 | 0.00110 | — |
| Push against a heavy door | Action | Wall | 0.9924 | 0.00108 | — |
| Retiré balance | Dance | Feet | 0.9915 | 0.00113 | — |
| Kneeling spiral | Dance | Knees | 0.9933 | 0.00117 | — |
| Partnerless waltz frame | Dance | Feet | 0.9911 | 0.00109 | — |
| Low breakdance freeze | Dance | Palm | 0.9935 | 0.00113 | — |
| Side leap with tucked leg | Dance | Airborne | 0.9927 | 0.00116 | — |
| Deep second-position plié | Dance | Feet | 0.9935 | 0.00114 | F1 left sole 0.7 cm, F1 right sole 0.7 cm |
| Body wave with trailing arms | Dance | Feet | 0.9935 | 0.00115 | — |
| Heel-toe shuffle | Dance | Feet | 0.9936 | 0.00111 | — |
| Eagle balance | Yoga | Feet | 0.9943 | 0.00111 | — |
| Revolved chair | Yoga | Feet | 0.9943 | 0.00109 | — |
| Forearm stand | Yoga | Forearms | 0.9935 | 0.00110 | — |
| Pigeon fold | Yoga | Knee | 0.9932 | 0.00103 | — |
| Reverse warrior | Yoga | Feet | 0.9930 | 0.00114 | — |
| Camel | Yoga | Knees | 0.9969 | 0.00122 | — |
| Seated half spinal twist | Yoga | Seat | 0.9953 | 0.00115 | — |
| Side plank with lifted leg | Yoga | Palm | 0.9928 | 0.00119 | F1 left palm 2.5 cm |
| Curl on one side | Floor | Side | 0.9940 | 0.00118 | — |
| Shin box sit | Floor | Seat | 0.9965 | 0.00115 | — |
| Crab reach | Floor | Palm | 0.9938 | 0.00111 | — |
| Kneel with forehead down | Floor | Knees | 0.9958 | 0.00113 | — |
| Prone swimmer hold | Floor | Belly | 0.9927 | 0.00102 | — |
| Scissor legs on back | Floor | Back | 0.9935 | 0.00106 | — |
| Half roll onto a shoulder | Floor | Shoulders | 0.9937 | 0.00113 | F1 shoulders 2.7 cm |
| Seated straddle reach | Floor | Seat | 0.9920 | 0.00109 | — |

## Pairs

| Intent | Style | Support | Overlap | RGB | Gaps |
| --- | --- | --- | ---: | ---: | --- |
| Dance dip | Dance | Feet | 0.9929 | 0.00123 | — |
| Handshake | Everyday | Feet | 0.9931 | 0.00130 | — |
| Passing high five | Everyday | Feet | 0.9933 | 0.00127 | — |
| Walking arm in arm | Everyday | Feet | 0.9935 | 0.00141 | — |
| Hands on shoulders from behind | Everyday | Feet | 0.9936 | 0.00128 | — |
| Share a secret | Everyday | Feet | 0.9939 | 0.00144 | — |
| Back-to-back lean | Portrait | Feet | 0.9945 | 0.00119 | — |
| Seated conversation | Portrait | Chair | 0.9946 | 0.00133 | — |
| Side hug | Portrait | Feet | 0.9939 | 0.00145 | — |
| One up and one kneeling | Portrait | Knees, Feet | 0.9939 | 0.00138 | — |
| Shoulder to shoulder laughing | Portrait | Feet | 0.9944 | 0.00138 | — |
| Help someone up | Action | Knees, Feet | 0.9941 | 0.00133 | — |
| Partner stretch | Action | Feet | 0.9927 | 0.00126 | — |
| Relay pass | Action | Feet | 0.9931 | 0.00127 | — |
| Two-person counterbalance | Action | Feet | 0.9935 | 0.00131 | — |
| Catch a stumbling partner | Action | Feet | 0.9934 | 0.00129 | — |
| Guide a turn | Dance | Feet | 0.9910 | 0.00136 | — |
| Mirror dance | Dance | Feet | 0.9904 | 0.00131 | — |
| Hands forming an arch | Dance | Feet | 0.9902 | 0.00131 | — |
| Floor duet | Floor | Seat, Knees | 0.9919 | 0.00122 | — |
| Offer a hand on stairs | Everyday | Feet | 0.9942 | 0.00129 | — |
| Pass a parcel | Everyday | Feet | 0.9938 | 0.00130 | — |
| Fasten a necklace | Everyday | Feet | 0.9940 | 0.00125 | — |
| Walk under one umbrella | Everyday | Feet | 0.9923 | 0.00147 | F2 right sole 0.8 cm |
| Lean in for a selfie | Everyday | Feet | 0.9927 | 0.00136 | — |
| Adjust a partner’s collar | Fashion | Feet | 0.9938 | 0.00120 | — |
| Seated back to back | Portrait | Seat | 0.9957 | 0.00124 | F1 seat 1.2 cm, F2 left sole 0.7 cm, F2 seat 1.6 cm |
| Draped arm over a seated partner | Portrait | Chair, Feet | 0.9938 | 0.00130 | — |
| Side by side on a ledge | Fashion | Chair | 0.9940 | 0.00139 | — |
| Peek over a shoulder | Portrait | Feet | 0.9935 | 0.00128 | — |
| Wheelbarrow balance | Action | Palms, Feet | 0.9925 | 0.00116 | F1 left palm 1.2 cm, F1 right palm 1.2 cm |
| Tandem rowing | Action | Seat | 0.9925 | 0.00127 | F1 left sole 0.9 cm, F1 right sole 0.9 cm, F2 left sole 0.7 cm, F2 right sole 0.7 cm |
| Race to the finish | Action | Feet | 0.9923 | 0.00132 | — |
| Spot a handstand | Action | Palms, Feet | 0.9925 | 0.00129 | — |
| Jump a shared puddle | Action | Airborne | 0.9917 | 0.00127 | — |
| Promenade hold | Dance | Feet | 0.9929 | 0.00134 | — |
| Low tango lunge | Dance | Feet | 0.9929 | 0.00122 | — |
| Linked elbow spin | Dance | Feet | 0.9920 | 0.00132 | — |
| Reclining echo | Floor | Back, Belly | 0.9933 | 0.00114 | — |
| Partner boat balance | Yoga | Seat | 0.9921 | 0.00121 | — |

## Three figures

| Intent | Style | Support | Overlap | RGB | Gaps |
| --- | --- | --- | ---: | ---: | --- |
| Help a friend walk | Everyday | Feet | 0.9937 | 0.00171 | F3 left sole 1.1 cm |
| Relay runner between two teammates | Action | Feet | 0.9907 | 0.00148 | — |
| Friends on a step | Portrait | Chair, Chair, Feet | 0.9931 | 0.00159 | — |
| Two dancers frame a turn | Dance | Feet | 0.9862 | 0.00137 | — |
| Low central crouch and two reaches | Action | Feet | 0.9912 | 0.00154 | F1 left sole 0.7 cm, F1 right sole 0.7 cm |
| Seated triangle | Floor | Seat | 0.9942 | 0.00133 | — |
| Three-way high five | Everyday | Feet | 0.9933 | 0.00138 | — |
| Jazz trio in a diagonal | Dance | Feet, Airborne, Feet | 0.9825 | 0.00128 | — |
| Whisper down the line | Everyday | Feet | 0.9939 | 0.00170 | — |
| Two kneeling and one airborne | Dance | Airborne, Knees, Knees | 0.9870 | 0.00133 | — |
| Circular seated stretch | Yoga | Seat | 0.9920 | 0.00130 | F1 seat 1.7 cm, F2 seat 1.5 cm, F3 seat 1.1 cm |
| Staggered hurdle race | Action | Feet, Airborne, Feet | 0.9882 | 0.00130 | — |

## Four figures

| Intent | Style | Support | Overlap | RGB | Gaps |
| --- | --- | --- | ---: | ---: | --- |
| Dance ripple | Dance | Feet | 0.9878 | 0.00153 | — |
| Running start in staggered lanes | Action | Feet | 0.9872 | 0.00138 | F2 left sole 0.7 cm, F2 right sole 0.7 cm |
| Two seated and two standing | Portrait | Chair, Feet, Chair, Feet | 0.9901 | 0.00166 | — |
| Crossing paths | Everyday | Feet | 0.9916 | 0.00153 | — |
| Four-way floor stretch | Floor | Seat | 0.9922 | 0.00151 | — |
| Two linked turns | Dance | Feet | 0.9877 | 0.00159 | — |
| Four corners of a huddle | Everyday | Feet | 0.9923 | 0.00141 | — |
| Tandem balance pairs | Yoga | Seat, Seat, Knees, Feet | 0.9864 | 0.00127 | — |
| Passing an object down the line | Everyday | Feet | 0.9872 | 0.00144 | — |
| Crouched group selfie | Portrait | Feet, Knees, Feet, Feet | 0.9933 | 0.00155 | F1 left sole 0.7 cm, F1 right sole 0.7 cm, F3 left sole 0.7 cm, F3 right sole 0.7 cm |
| Falling domino dance | Dance | Foot | 0.9841 | 0.00140 | F1 left sole 0.6 cm, F2 left sole 1.6 cm |
| Standing arch over a seated pair | Dance | Feet, Feet, Seat, Seat | 0.9905 | 0.00143 | F4 seat 1.2 cm |

## Five figures

| Intent | Style | Support | Overlap | RGB | Gaps |
| --- | --- | --- | ---: | ---: | --- |
| Fan of five | Portrait | Feet | 0.9898 | 0.00131 | F1 right sole 1.0 cm, F2 right sole 1.0 cm, F3 right sole 1.0 cm, F4 right sole 1.0 cm, F5 right sole 1.0 cm |
| Staggered band portrait | Portrait | Feet, Knees, Feet, Chair, Feet | 0.9914 | 0.00133 | — |
| Staggered jumping sequence | Action | Feet, Feet, Airborne, Airborne, Feet | 0.9879 | 0.00116 | F1 left sole 0.7 cm, F1 right sole 0.7 cm |
| Seated semicircle | Portrait | Chair | 0.9926 | 0.00126 | — |
| Alternating side bends | Yoga | Feet | 0.9874 | 0.00121 | — |
| Two pairs and a soloist | Dance | Feet, Feet, Airborne, Feet, Feet | 0.9905 | 0.00125 | — |
| Five-point floor star | Floor | Back | 0.9862 | 0.00120 | — |
| Crowded elevator | Everyday | Feet | 0.9955 | 0.00152 | — |
| Cheering a finish | Action | Feet, Knees, Feet, Feet, Airborne | 0.9899 | 0.00123 | — |
| Passing through a double arch | Dance | Feet | 0.9925 | 0.00130 | — |
| Five models on a staircase | Fashion | Feet | 0.9905 | 0.00132 | — |
| Linked elbow circle | Everyday | Feet | 0.9964 | 0.00135 | — |

## Six figures

| Intent | Style | Support | Overlap | RGB | Gaps |
| --- | --- | --- | ---: | ---: | --- |
| Team hands in | Everyday | Feet | 0.9967 | 0.00136 | F1 left sole 0.7 cm, F2 left sole 0.7 cm, F3 left sole 0.7 cm, F4 left sole 0.7 cm, F5 left sole 0.7 cm, F6 left sole 0.7 cm |
| Two staggered rows | Portrait | Knees, Feet, Chair, Feet, Seat, Feet | 0.9925 | 0.00146 | — |
| Dancers in a V | Dance | Feet | 0.9835 | 0.00117 | — |
| Three conversation pairs | Everyday | Feet | 0.9898 | 0.00127 | — |
| Floor-to-standing wave | Dance | Seat, Knees, Feet, Feet, Feet, Feet | 0.9891 | 0.00129 | F3 left sole 0.7 cm, F3 right sole 0.7 cm |
| Six runners rounding a bend | Action | Feet | 0.9866 | 0.00122 | — |
| Three levels of a cast portrait | Portrait | Seat, Seat, Chair, Feet, Feet, Feet | 0.9946 | 0.00143 | F2 seat 1.2 cm |
| Two intersecting dance lines | Dance | Feet, Feet, Airborne, Feet, Knees, Knees | 0.9887 | 0.00125 | — |
| Six seated around a table | Everyday | Chair | 0.9942 | 0.00127 | — |
| Staggered yoga balances | Yoga | Feet, Palms, Seat, Feet, Palms, Seat | 0.9870 | 0.00120 | — |
| Group jump at different heights | Action | Airborne | 0.9853 | 0.00118 | — |
| Three dancers framed by three kneeling partners | Dance | Knees, Feet, Knees, Feet, Knees, Feet | 0.9890 | 0.00128 | — |

## Partial gestures

| Intent | Style | Support | Overlap | RGB | Gaps |
| --- | --- | --- | ---: | ---: | --- |
| Relaxed curl | Hand | Partial | 0.9977 | 0.00116 | — |
| Flat palm | Hand | Partial | 0.9977 | 0.00115 | — |
| Loose fist | Hand | Partial | 0.9983 | 0.00112 | — |
| Point | Hand | Partial | 0.9980 | 0.00111 | — |
| Precision pinch | Hand | Partial | 0.9983 | 0.00115 | — |
| Spread fingers | Hand | Partial | 0.9982 | 0.00114 | — |
| Straight index | Finger | Partial | 0.9971 | 0.00118 | — |
| Curled little finger | Finger | Partial | 0.9978 | 0.00117 | — |
| Tucked thumb | Finger | Partial | 0.9972 | 0.00120 | — |
| Bent middle knuckle | Finger | Partial | 0.9977 | 0.00117 | — |
| Wrist flexion | Hand | Partial | 0.9982 | 0.00118 | — |
| Elbow bend | Arm | Partial | 0.9979 | 0.00117 | — |
| Folded arms | Arm | Partial | 0.9978 | 0.00122 | — |
| One arm overhead | Arm | Partial | 0.9966 | 0.00114 | — |
| Shoulders raised | Arm | Partial | 0.9976 | 0.00122 | — |
| Head tilted with neck turn | Portrait | Partial | 0.9984 | 0.00123 | — |
| Torso countertwist | Portrait | Partial | 0.9968 | 0.00136 | — |
| Two arms framing the head | Arm | Partial | 0.9957 | 0.00114 | — |
| Bent knee | Leg | Partial | 0.9968 | 0.00124 | — |
| Crossed ankles | Leg | Partial | 0.9966 | 0.00127 | — |
| Turned-out leg | Leg | Partial | 0.9951 | 0.00124 | — |
| Wide squat stance | Leg | Partial | 0.9950 | 0.00116 | — |
| Pointed foot | Foot | Partial | 0.9967 | 0.00095 | — |
| Toes lifted | Foot | Partial | 0.9969 | 0.00099 | — |
